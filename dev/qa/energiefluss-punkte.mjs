// Energy flow (E1): do the dots lie on their lines? Helper for r9737 and, run by itself, the big matrix (#308, not
// part of the gate): browsers x widths x device scales, each cell freshly opened and after resizing the open popup.
//
//   CASORA_URL=http://localhost:<port> CASORA_TOKENS="$(node dev/qa/token.mjs)" node dev/qa/energiefluss-punkte.mjs
//     [--engines webkit,chromium] [--scales 1,2,3] [--widths 320,344,…] [--no-cqw] [--perf] [--shots <dir>]
//   --no-cqw   a browser without container query units: the cqw declarations and the size container are taken out
//              of the flow's styles in the page (what remains is the percent fallback)
//   --perf     with Casora's performance mode on (localStorage casora_perf)
// Output: one line per cell and a table, the largest distance in px between a dot's centre and its line over a full
// animation cycle (every dot of every line, also the lines without power: their dots run hidden).
// The sensors exist only in the browser (invented ids), nothing is saved.
import { pathToFileURL } from 'node:url';

const W = { unit_of_measurement: 'W', device_class: 'power', state_class: 'measurement' };
export const flowIds = (tag) => ({ home: `sensor.qa_${tag}_home`, solar: `sensor.qa_${tag}_solar`, soc: `sensor.qa_${tag}_soc`,
  grid: `sensor.qa_${tag}_grid`, chg: `sensor.qa_${tag}_charge`, dis: `sensor.qa_${tag}_discharge` });
// Solar to the house and the battery, the grid to the house: three lines with power, two of them with a bend.
export const flowStates = (ID) => ({
  [ID.home]: { state: '900', attributes: { ...W, friendly_name: 'Haus' } },
  [ID.solar]: { state: '700', attributes: { ...W, friendly_name: 'Solar' } },
  [ID.soc]: { state: '26', attributes: { unit_of_measurement: '%', device_class: 'battery', friendly_name: 'Akku' } },
  [ID.grid]: { state: '500', attributes: { ...W, friendly_name: 'Netz' } },
  [ID.chg]: { state: '300', attributes: { ...W, friendly_name: 'Laden' } },
  [ID.dis]: { state: '0', attributes: { ...W, friendly_name: 'Entladen' } },
});

// An energy tile with solar, battery and grid, made in the browser and tapped: the energy popup with the flow.
// Returns the number of lines with dots (0: no flow).
export async function openFlow(page, ID, { touch = true } = {}) {
  await page.evaluate(async ([I]) => {
    const root = document.querySelector('home-assistant').shadowRoot;
    root.querySelectorAll('.qa-flow-tile').forEach((x) => x.remove());
    const h = await window.loadCardHelpers();
    const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_energy', entity: I.home,
      variables: { entity_solar_power: I.solar, entity_battery_soc: I.soc, entity_netz_power: I.grid,
        entity_battery_charge: I.chg, entity_battery_discharge: I.dis } });
    el.classList.add('qa-flow-tile');
    el.hass = document.querySelector('home-assistant').hass;
    el.style.cssText = 'position:fixed;left:50px;top:200px;width:220px;height:140px;z-index:99999;';
    root.appendChild(el);
  }, [ID]);
  await page.waitForTimeout(1500);
  const at = await page.evaluate(() => { const el = document.querySelector('home-assistant').shadowRoot.querySelector('.qa-flow-tile');
    const r = (el.shadowRoot && el.shadowRoot.querySelector('ha-card') || el).getBoundingClientRect();
    return { x: r.x + Math.min(r.width, 200) / 2, y: r.y + Math.min(r.height, 120) / 2 }; });
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  let n = 0;
  for (let i = 0; i < 40 && !n; i++) {
    await page.waitForTimeout(300);
    n = await page.evaluate(() => { const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
      return pop ? window.__pierce('[data-casora-kind="e1"] [data-e1-dot]', pop.shadowRoot).length : 0; });
  }
  // The tile lay over the popup only to be tapped; the sheet has come to rest.
  await page.evaluate(() => document.querySelector('home-assistant').shadowRoot.querySelectorAll('.qa-flow-tile').forEach((x) => { x.style.display = 'none'; }));
  await page.waitForTimeout(1200);
  return n;
}
export async function closeFlow(page) {
  await page.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  await page.waitForTimeout(700);
}

// In the page: every dot of every line at `steps` moments of its cycle (the animation is held and set to that
// moment), its centre's distance to the line on screen. { stage, lines, dots, samples, max, worst, perLine, shown }.
const MEASURE = (steps) => {
  const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
  const box = pop ? window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot)[0] : null;
  if (!box) return null;
  const r2 = (v) => Math.round(v * 100) / 100;
  const out = { stage: r2(box.querySelector('[data-e1-stage]').getBoundingClientRect().width), lines: [], dots: 0, samples: 0, max: 0, worst: null, perLine: {},
    shown: [...box.querySelectorAll('[data-e1-dot]')].filter((d) => getComputedStyle(d).opacity === '1' && getComputedStyle(d).display !== 'none').length,
    display: [...new Set([...box.querySelectorAll('[data-e1-dot]')].map((d) => getComputedStyle(d).display))].join(',') };
  box.querySelectorAll('[data-e1-dot]').forEach((wrap) => {
    const k = wrap.getAttribute('data-e1-dot'), line = box.querySelector('[data-e1-line="' + k + '"]');
    const L = line.getTotalLength(), m = line.getScreenCTM(), pts = [];
    for (let s = 0; s <= L; s += 0.5) { const p = line.getPointAtLength(s); pts.push([m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]); }
    out.lines.push(k); out.perLine[k] = 0;
    [...wrap.children].forEach((d, i) => {
      const an = d.getAnimations()[0];
      if (!an) return;
      out.dots++;
      const dur = an.effect.getComputedTiming().duration, state = an.playState, t0 = an.currentTime;
      an.pause();
      for (let s = 0; s < steps; s++) {
        an.currentTime = dur * (s + 0.5) / steps;
        // Past its line's end a dot is hidden.
        if (getComputedStyle(d).opacity === '0') continue;
        const r = d.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        let best = 1e9, bx = 0, by = 0;
        pts.forEach((p) => { const q = Math.hypot(p[0] - cx, p[1] - cy); if (q < best) { best = q; bx = cx - p[0]; by = cy - p[1]; } });
        out.samples++;
        if (best > out.perLine[k]) out.perLine[k] = r2(best);
        if (best > out.max) { out.max = r2(best); out.worst = { line: k, dot: i, at: r2((s + 0.5) / steps), dx: r2(bx), dy: r2(by), size: r2(r.width) }; }
      }
      an.currentTime = t0;
      if (state === 'running') an.play();
    });
  });
  return out;
};
export const measureFlow = (page, steps = 16) => page.evaluate(MEASURE, steps);

// A browser without container query units: no cqw declarations, no size container (in the open popup's flow).
export const dropCqw = (page) => page.evaluate(() => {
  const pop = window.__pierce('casora-popup').find((p) => p.hasAttribute('open'));
  const box = pop ? window.__pierce('[data-casora-kind="e1"]', pop.shadowRoot)[0] : null;
  if (!box) return 0;
  let n = 0;
  box.querySelectorAll('style').forEach((s) => {
    const t = s.textContent.replace(/transform:translate\([^)]*cqw[^)]*\);/g, () => { n++; return ''; });
    if (t === s.textContent) return;
    // A new style element under new animation names, so the running animations take the keyframes without cqw.
    const fresh = document.createElement('style');
    fresh.textContent = t.replace(/casora-flow-dot-/g, 'casora-flow-dot-nocqw-');
    s.replaceWith(fresh);
  });
  if (n) box.querySelectorAll('[data-e1-dot] i').forEach((d) => { d.style.animationName = d.style.animationName.replace('casora-flow-dot-', 'casora-flow-dot-nocqw-'); });
  const st = box.querySelector('[data-e1-stage]');
  if (st) st.style.containerType = 'normal';
  return n;
});

// ── The matrix (run by itself) ─────────────────────────────────────────────
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { open, casoraDashboard, dashboard, fakeStates } = await import('./regress/lib.mjs');
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > -1 ? process.argv[i + 1] : d; };
  const flag = (k) => process.argv.includes('--' + k);
  const engines = arg('engines', 'webkit,chromium').split(',');
  const scales = arg('scales', '1,2,3').split(',').map(Number);
  // Phones upright, two phones turned (667x375, 852x393), a tablet and a desktop.
  const widths = arg('widths', '320,344,360,375,390,392,393,414,430,667x375,852x393,768,1440').split(',');
  const shots = arg('shots', null), noCqw = flag('no-cqw'), perf = flag('perf');
  const dash = await casoraDashboard();
  const ID = flowIds('fm');
  const size = (w) => { const [a, b] = String(w).split('x').map(Number); return { width: a, height: b || (a >= 768 ? (a >= 1000 ? 900 : 1024) : 760) }; };
  const table = {};
  let bad = 0;
  for (const engine of engines) for (const scale of scales) {
    // Phones (touch, phone sheet) and the wide ones (dialog) each in one browser; the popup is opened anew per width.
    for (const group of [widths.filter((w) => size(w).width < 768 || /x/.test(w)), widths.filter((w) => size(w).width >= 768 && !/x/.test(w))]) {
      if (!group.length) continue;
      const mobile = size(group[0]).width < 768 || /x/.test(group[0]);
      const { page, browser, context } = await open({ ...size(group[0]), mobile, scale, safari: engine === 'webkit' });
      if (perf) await context.addInitScript(() => localStorage.setItem('casora_perf', 'on'));
      await dashboard(page, dash.url, 3);
      await fakeStates(page, flowStates(ID), { sticky: true });
      let prev = null;
      for (const w of group) {
        const col = engine + ' @' + scale;
        await page.setViewportSize(size(w));
        await page.waitForTimeout(700);
        // The popup of the width before, resized to this one while open.
        let resized = null;
        if (prev) { if (noCqw) await dropCqw(page); resized = await measureFlow(page); await closeFlow(page); }
        let n = await openFlow(page, ID, { touch: mobile });
        // A turned phone lays the page out anew: the first tap can meet the tile too early.
        if (!n) { await closeFlow(page); n = await openFlow(page, ID, { touch: mobile }); }
        if (noCqw) await dropCqw(page);
        const fresh = n ? await measureFlow(page) : null;
        if (shots && fresh) await page.screenshot({ path: `${shots}/${engine}_${scale}_${w}${noCqw ? '_nocqw' : ''}.png` });
        (table[w] = table[w] || {})[col] = (fresh ? fresh.max.toFixed(2) : 'kein Fluss') + (resized ? ' / ' + resized.max.toFixed(2) : '');
        if (!fresh || fresh.max >= 1 || (resized && resized.max >= 1)) bad++;
        console.log(`${col} ${w}: stage ${fresh && fresh.stage} lines ${fresh && fresh.lines.join(',')} dots ${fresh && fresh.dots} samples ${fresh && fresh.samples} shown ${fresh && fresh.shown}`
          + ` max ${fresh && fresh.max} ${fresh && fresh.worst ? JSON.stringify(fresh.worst) : ''}${resized ? ' | resized from ' + prev + ': max ' + resized.max + ' ' + JSON.stringify(resized.worst) : ''}`);
        prev = w;
      }
      await browser.close();
    }
  }
  const cols = [...new Set(Object.values(table).flatMap((r) => Object.keys(r)))];
  console.log('\nLargest distance dot to line in px (freshly opened / resized from the row above while open)');
  console.log('| width | ' + cols.join(' | ') + ' |');
  console.log('|---|' + cols.map(() => '---|').join(''));
  for (const w of widths) if (table[w]) console.log('| ' + w + ' | ' + cols.map((c) => table[w][c] || '').join(' | ') + ' |');
  console.log(bad ? `\n${bad} cell(s) at 1 px or more` : '\nall cells under 1 px');
  process.exit(bad ? 1 : 0);
}
