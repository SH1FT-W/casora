// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json#casora_badge_base
// Issue #267: in the Casora theme the header badges mixed white and dark symbols in their coloured circles (Klima,
// Updates white; Sicherheit, Szenen, Personen dark), because the default badge colours sit right at the contrast
// threshold. Owner, 29.11.2026: the symbol in a badge circle is always white. Expected: every badge with a filled
// circle draws its symbol white.
import { open, casoraDashboards, dashboard, check, need, finish, usePage } from './lib.mjs';

const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && d.url === 'qa-arbeit') || all.find((d) => !d.mobile);
await need('a Casora dashboard', desk, all.map((d) => d.url));

const { page } = await open({ width: 1440, height: 900, dark: false, theme: 'Casora' });
usePage(page);
await dashboard(page, desk.url);
await page.waitForTimeout(2500);
// The badge circles: where they are and their fill (a 1-px canvas resolves color-mix(), which reports color(srgb …)).
const cells = await page.evaluate(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const px = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return Array.from(cx.getImageData(0, 0, 1, 1).data); };
  const out = [];
  for (const b of window.__pierce('button-card')) {
    const tpl = [].concat((b._config && b._config.template) || []).join(',');
    if (!/casora_badge/.test(tpl) || !b.shadowRoot) continue;
    const cell = b.shadowRoot.querySelector('#img-cell');
    const r = cell && cell.getBoundingClientRect();
    if (!r || !r.width || r.top < 0 || r.bottom > innerHeight) continue;
    const bg = px(getComputedStyle(cell).backgroundColor);
    if (bg[3] < 128) continue;   // no filled circle (off state, other designs)
    out.push({ tpl, x: r.left, y: r.top, w: r.width, h: r.height, bg });
  }
  return out;
});
await need('header badges with a filled circle', cells.length >= 3, cells);
// The symbol's pixels inside each circle (those far from the fill), read from a screenshot: their mean brightness.
const m = [];
for (const c of cells) {
  const png = await page.screenshot({ clip: { x: c.x + c.w * 0.2, y: c.y + c.h * 0.2, width: c.w * 0.6, height: c.h * 0.6 } });
  const lum = await page.evaluate(async ([b64, bg]) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
    const cx = cv.getContext('2d'); cx.drawImage(bm, 0, 0);
    const d = cx.getImageData(0, 0, bm.width, bm.height).data;
    const Y = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b, y0 = Y(bg[0], bg[1], bg[2]);
    let n = 0, sum = 0;
    for (let i = 0; i < d.length; i += 4) { const y = Y(d[i], d[i + 1], d[i + 2]); if (Math.abs(y - y0) > 50) { n++; sum += y; } }
    return n ? { mean: Math.round(sum / n), lighter: sum / n > y0, n } : null;
  }, [png.toString('base64'), c.bg]);
  m.push({ tpl: c.tpl.slice(0, 40), bg: c.bg.slice(0, 3), lum });
}
const notWhite = m.filter((x) => x.lum && !x.lum.lighter);
await check('every badge symbol on its coloured circle is white (lighter than the circle)', notWhite.length === 0, { notWhite, all: m.length });
await finish();
