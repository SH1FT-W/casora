// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#_casoraSaver,DRAW.uhr,S.syncHands,S.clockHands,mount custom_components/casora/panel/casora-panel.js#casora_screensaver_clock
// The Clock screensaver ("uhr") on a wall tablet with touch (1180 × 820): the analog face shows HA's time (hour and
// minute hand where the clock says, the second hand sweeps on its own between redraws), the digits show the same time
// in the dashboard's 12/24 hours, and a tap on the clock wakes the dashboard (the clock has no buttons).
// Pictures: R951_BILD=<folder> (analog and digital, light and dark).
import fs from 'node:fs';
import { ws } from '../ws.mjs';
import { open, ready, check, need, finish, atFinish } from './lib.mjs';

const DASH = process.env.CASORA_QA_DASH || 'qa-arbeit';
const BILD = process.env.R951_BILD || '';
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: DASH });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: before }); c.close(); });
const save = async (vars) => {
  const cfg = JSON.parse(JSON.stringify(before));
  for (const v of cfg.views || []) { const h = (v.cards || [])[0]; if (h && h.variables) Object.assign(h.variables, vars); }
  await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: cfg });
};

const UA = 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const start = async (dark) => {
  const { page } = await open({ width: 1180, height: 820, touch: true, scale: 2, dark, userAgent: UA });
  await ready(page, '/' + DASH + '/home?casora_saver=1', () => window.__pierce && window.__pierce('button-card').length > 3 && !!window._casoraSaver);
  await page.waitForTimeout(1500);
  await page.evaluate(() => window._casoraSaver.start());
  await page.waitForFunction(() => !!document.querySelector('.cs-sv-layer .cs-sv[data-kind="uhr"]'), null, { timeout: 15000 }).catch(() => {});
  return page;
};
// The angle a hand is turned to right now (from its computed transform), and what HA's clock says it should be.
const hands = (page) => page.evaluate(() => {
  const ang = (sel) => {
    const el = document.querySelector('.cs-sv-layer ' + sel);
    if (!el) return null;
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return (Math.atan2(m.b, m.a) * 180 / Math.PI + 360) % 360;
  };
  const hass = document.querySelector('home-assistant').hass, w = window.casoraWall(Date.now(), hass);
  return { h: ang('.cs-hh'), m: ang('.cs-hm'), s: ang('.cs-hs'),
    want: { h: ((w.hour % 12) * 60 + w.minute + w.second / 60) / 2, m: (w.minute + w.second / 60) * 6, s: w.second * 6 } };
});
const off = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

for (const dark of BILD ? [false, true] : [false]) {
  await save({ casora_screensaver_kind: 'uhr', casora_screensaver_clock: '' });
  const page = await start(dark);
  await need('Clock screensaver shown', await page.evaluate(() => !!document.querySelector('.cs-sv-layer .cs-face')));
  if (!dark) {
    const a = await hands(page);
    await check('hour and minute hand show HA\'s time', a.h != null && off(a.h, a.want.h) < 2 && off(a.m, a.want.m) < 3, a);
    await check('second hand on the second', off(a.s, a.want.s) < 12, a);
    await page.waitForTimeout(2000);
    const b = await hands(page);
    const moved = (b.s - a.s + 360) % 360;
    await check('the second hand sweeps on its own (about 12° in 2 s)', moved > 8 && moved < 20, { a: a.s, b: b.s, moved });
  }
  if (BILD) { fs.mkdirSync(BILD, { recursive: true }); await page.screenshot({ path: BILD + '/uhr-analog-' + (dark ? 'dunkel' : 'hell') + '.png' }); }
  if (!dark) {
    // The clock is view-only: a tap on the face wakes the dashboard.
    const at = await page.evaluate(() => { const r = document.querySelector('.cs-sv-layer .cs-face').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.touchscreen.tap(at[0], at[1]);
    await page.waitForFunction(() => !document.querySelector('.cs-sv-layer'), null, { timeout: 5000 }).catch(() => {});
    await check('a tap on the clock wakes the dashboard', await page.evaluate(() => !document.querySelector('.cs-sv-layer')));
  }
  await page.context().browser().close();

  await save({ casora_screensaver_kind: 'uhr', casora_screensaver_clock: 'digital' });
  const p2 = await start(dark);
  const d = await p2.evaluate(() => {
    const big = document.querySelector('.cs-sv-layer .cs-big');
    const hass = document.querySelector('home-assistant').hass, w = window.casoraWall(Date.now(), hass);
    const r = big ? big.getBoundingClientRect() : null;
    return { text: big ? big.getAttribute('aria-label') : '', h: w.hour, m: w.minute, face: !!document.querySelector('.cs-sv-layer .cs-face'), h12: !!document.querySelector('.cs-sv-layer .cs-h12'),
      w: r ? r.width : 0, fits: r ? r.left >= 0 && r.right <= innerWidth : false, size: big ? parseFloat(getComputedStyle(big).fontSize) : 0 };
  });
  if (!dark) {
    const hh = d.h12 ? String((d.h + 11) % 12 + 1) : String(d.h).padStart(2, '0');
    const okText = (t) => [0, 1].some((k) => t.startsWith((d.h12 ? String(((d.h + 11) % 12) + 1) : String(d.h).padStart(2, '0')) + ':' + String((d.m - k + 60) % 60).padStart(2, '0')));
    await check('large digits with HA\'s time, no face', !d.face && okText(d.text), { ...d, hh });
    await check('the digits are big and fit the screen', d.size >= 300 && d.fits, d);
  }
  if (BILD) await p2.screenshot({ path: BILD + '/uhr-digital-' + (dark ? 'dunkel' : 'hell') + '.png' });
  await p2.context().browser().close();
}
await finish();
