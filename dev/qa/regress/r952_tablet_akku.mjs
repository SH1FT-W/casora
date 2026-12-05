// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/53-tablet-battery.js dashboards/casora/button_card_templates.json#casora_room
// Wall tablet battery (casora_tablet_battery): on a wall tablet with touch (1180 × 820) running in Fully Kiosk Browser
// (its JavaScript interface stubbed: 15 %, not plugged in) a small battery sits under the top right capsule, and the
// bell has „Tablet-Akku schwach“. Plugged in: no bell entry. Off by default: without the setting nothing shows; on a
// desktop with the setting on nothing shows either (wall tablets only).
// Pictures: R952_BILD=<folder> (head bar light and dark, the bell open).
import fs from 'node:fs';
import { ws } from '../ws.mjs';
import { open, ready, check, need, finish, atFinish } from './lib.mjs';

const DASH = process.env.CASORA_QA_DASH || 'qa-arbeit';
const BILD = process.env.R952_BILD || '';
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: DASH });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: before }); c.close(); });
const save = async (vars) => {
  const cfg = JSON.parse(JSON.stringify(before));
  for (const v of cfg.views || []) {
    const h = (v.cards || [])[0];
    if (h && h.variables) for (const [k, x] of Object.entries(vars)) { if (x === undefined) delete h.variables[k]; else h.variables[k] = x; }
  }
  await c.cmd({ type: 'lovelace/config/save', url_path: DASH, config: cfg });
};
const UA = 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const page0 = async ({ dark = false, tablet = true, level = 15, plugged = false } = {}) => {
  const o = await open(tablet ? { width: 1180, height: 820, touch: true, scale: 2, dark, userAgent: UA } : { width: 1440, height: 900, dark });
  await o.context.addInitScript(([l, p]) => { window.fully = { getBatteryLevel: () => l, isPlugged: () => p }; }, [level, plugged]);
  await ready(o.page, '/' + DASH + '/home?casora_saver=0', () => window.__pierce && window.__pierce('button-card').length > 3 && !!window._casoraTabletBattery);
  await o.page.waitForTimeout(3000);
  return o.page;
};
const look = (page) => page.evaluate(() => {
  const el = window.__pierce('.casora-tbat')[0];
  const r = el ? el.getBoundingClientRect() : null;
  const bell = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_notifications_button'));
  const br = bell ? bell.getBoundingClientRect() : null;
  const rows = (window._casoraNotify && window._casoraNotify.rows) || [];
  const row = rows.find((x) => x.id === 'casora:tablet-battery');
  return { shown: !!(el && r.width), text: el ? el.textContent.trim() : '', level: el ? (el.querySelector('[data-level]') || {}).dataset?.level : '',
    box: r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) },
    bell: br && { y: Math.round(br.y), bottom: Math.round(br.bottom), right: Math.round(br.right) }, row: row ? { label: row.label, value: row.value, tone: row.tone } : null };
});
const refresh = (page) => page.evaluate(() => Promise.resolve(window._casoraNotify && window._casoraNotify.refresh())).then(() => page.waitForTimeout(800));

// Off by default (the dashboard without the setting).
await save({ casora_tablet_battery: undefined, casora_tablet_battery_entity: undefined });
let page = await page0();
let s = await look(page);
await check('off by default: no battery in the head bar', !s.shown, s);
await page.context().browser().close();

await save({ casora_tablet_battery: true });
for (const dark of BILD ? [false, true] : [false]) {
  page = await page0({ dark });
  await refresh(page);
  s = await look(page);
  await need('battery shown on the tablet', s.shown, s);
  if (!dark) {
    await check('Fully\'s level, weak', s.text === '15 %' && s.level === 'low', s);
    await check('under the capsule, right edge with it', s.bell && s.box.y > s.bell.bottom && s.box.y - s.bell.bottom < 24 && Math.abs(s.box.right - s.bell.right) < 60, s);
    await check('bell entry „Tablet-Akku schwach“ with the level', s.row && s.row.label === 'Tablet-Akku schwach' && s.row.value === '15 %' && s.row.tone === 'warn', s.row);
  }
  if (BILD) {
    fs.mkdirSync(BILD, { recursive: true });
    await page.screenshot({ path: BILD + '/tablet-akku-kopf-' + (dark ? 'dunkel' : 'hell') + '.png', clip: { x: 0, y: 0, width: 1180, height: 260 } });
    if (!dark) {
      await page.evaluate(() => {
        const bell = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_notifications_button'));
        window._casoraNotify.open(bell);
      });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: BILD + '/tablet-akku-glocke.png' });
    }
  }
  await page.context().browser().close();
}

// Plugged in: the battery stays, no bell entry.
page = await page0({ plugged: true, level: 12 });
await refresh(page);
s = await look(page);
await check('charging: shown as charging, no bell entry', s.shown && s.level === 'charging' && !s.row, s);
await page.context().browser().close();
// Full: no entry. Desktop: nothing.
page = await page0({ level: 80 });
await refresh(page);
s = await look(page);
await check('80 %: shown, no bell entry', s.shown && s.text === '80 %' && s.level === 'ok' && !s.row, s);
await page.context().browser().close();
page = await page0({ tablet: false });
s = await look(page);
await check('desktop (no touch): no battery', !s.shown, s);
await finish();
