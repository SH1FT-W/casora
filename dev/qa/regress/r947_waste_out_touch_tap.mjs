// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/50-waste-out.js custom_components/casora/scripts/casora-core.js#casoraTap
// Issue #306: on an Android wall tablet (Chromium, touch) a finger tap on the waste popup's „Rausgestellt“ switch or
// its row did nothing; a mouse click worked. The popup cancels the touchend, so Chromium sends no click, and the
// switch listened for click only. Expected: one finger tap flips the switch exactly once (no second flip from the
// click echo), a tap on the row's label flips it too, a swipe over the row does not, mouse click and Enter still do.
// Touch Chromium (isMobile, hasTouch, Android user agent, 1280x800), taps with page.touchscreen.tap. Made-up bin
// sensors (fakeStates, sticky, this browser only) with residual waste today; the tile is built in the browser from
// the test house's casora_trash tile. The confirmation is the only thing saved; it is taken back at the end.
import { open, casoraDashboards, dashboard, check, need, finish, fakeStates, stable, atFinish } from './lib.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const all = await casoraDashboards();
const tileOf = (o) => {
  if (!o || typeof o !== 'object') return null;
  if ([].concat(o.template || []).includes('casora_trash')) return o;
  for (const x of Object.values(o)) { const t = tileOf(x); if (t) return t; }
  return null;
};
const desk = all.find((d) => !d.mobile && !/importiert/.test(d.url) && tileOf(d.config));
await need('Casora dashboard with a waste tile', desk);
const ymd = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const REST = 'sensor.qa_r947_restmuell', DUTY = 'binary_sensor.qa_r947_dienst';
const FAKE = {
  [DUTY]: { state: 'on', attributes: { friendly_name: 'QA Dienst' } },
  [REST]: { state: '0', attributes: { friendly_name: 'QA Restmüll', [ymd(0)]: 'QA Rest', [ymd(14)]: 'QA Rest' } },
};
const TILE = JSON.parse(JSON.stringify(tileOf(desk.config)));
TILE.variables = Object.assign({}, TILE.variables, { trash_sensors: { [REST]: 'Restmüll' }, trash_duty_entity: DUTY });

const { page } = await open({ dark: false, theme: 'Casora', width: 1280, height: 800, mobile: true, touch: true, userAgent: ANDROID });
await dashboard(page, desk.url, 3);
await fakeStates(page, FAKE, { sticky: true });
const built = await page.evaluate(async (tile) => {
  const ha = document.querySelector('home-assistant');
  const old = window.__pierce('button-card').find((b) => { const x = b.getBoundingClientRect(); return x.width > 140 && x.height > 50 && x.top > 60; });
  if (!old) return 'no tile as anchor';
  const el = document.createElement('button-card');
  el.id = 'qa-r947';
  el.setConfig(Object.assign({ type: 'custom:button-card' }, tile));
  el.hass = ha.hass;
  old.parentNode.insertBefore(el, old);
  await new Promise((res) => setTimeout(res, 1000));
  return 'ok';
}, TILE);
await need('waste tile with the made-up bins built', built === 'ok', built);
const KEY_NOW = () => {
  const el = window.__pierce('button-card').find((b) => b.id === 'qa-r947');
  const O = window._casoraWasteOut;
  return el && O ? O.key(window.casoraDevice.waste(document.querySelector('home-assistant').hass, el._config.variables)) : null;
};
const KEY = await stable(page, KEY_NOW, null, { until: (k) => !!k });
await need('residual waste due today (tile active)', KEY && /\|restmüll/.test(KEY), KEY);
const setOut = (key, out) => page.evaluate(([k, o]) => document.querySelector('home-assistant').hass.connection
  .sendMessagePromise({ type: 'casora/waste_out/set', key: k, out: o }).then((r) => !!r, () => false), [key, out]);
atFinish(() => setOut(KEY, false));
await setOut(KEY, false);

// Count the writes: one tap must write once (a second write is the double flip).
await page.evaluate(() => {
  const O = window._casoraWasteOut;
  window.__qaSets = [];
  const orig = O.set;
  O.set = function (h, k, out) { window.__qaSets.push(out); return orig.apply(this, arguments); };
});
// Open the waste popup like a tap on the tile body.
await page.evaluate(() => {
  const el = window.__pierce('button-card').find((x) => x.id === 'qa-r947');
  el.addEventListener('hass-action', (ev) => { const act = ev.detail && ev.detail.config && ev.detail.config.tap_action;
    if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(Object.assign({}, act.casora_popup, { src: el })); } }, { capture: true, once: true });
  el._handleAction({ detail: { action: 'tap' } }, { isIcon: false });
});
const ROW = () => {
  const S = window.casoraPopup && window.casoraPopup.surface;
  const sw = S && window.__pierce('[data-casora-wasteout]', S).find((x) => x.getBoundingClientRect().width > 0);
  if (!sw) return null;
  const row = sw.closest('.hui-row');
  const r = sw.getBoundingClientRect(), rr = row ? row.getBoundingClientRect() : r;
  return { on: sw.getAttribute('aria-checked') === 'true', x: r.x + r.width / 2, y: r.y + r.height / 2,
    lx: rr.x + Math.min(120, rr.width / 3), ly: rr.y + rr.height / 2, sets: window.__qaSets.slice() };
};
let row = await stable(page, ROW, null, { max: 12000, until: (r) => !!r });
await need('„Rausgestellt“ row in the waste popup', row, row);
await check('before: switch is off', !row.on, row);
await page.waitForTimeout(600);

// 1. Finger tap on the switch: on, exactly one write, still on after the click echo would have come.
row = await page.evaluate(ROW);
await page.touchscreen.tap(row.x, row.y);
row = await stable(page, ROW, null, { max: 6000, until: (r) => r && r.on });
await page.waitForTimeout(1200);
row = await page.evaluate(ROW);
await check('TOUCH tap on the switch turns it on', row && row.on, row);
await check('one tap = one flip (no second write from the click echo)', row && row.sets.length === 1 && row.sets[0] === true, row && row.sets);

// 2. Finger tap on the row's label (left of the switch): flips it once more.
let was = row.on, n0 = row.sets.length;
await page.touchscreen.tap(row.lx, row.ly);
row = await stable(page, ROW, null, { max: 6000, until: (r) => r && r.on !== was });
await page.waitForTimeout(1200);
row = await page.evaluate(ROW);
await check('TOUCH tap on the row label flips it', row && row.on !== was, row);
await check('label tap writes once', row && row.sets.length === n0 + 1, row && row.sets);

// 3. A swipe over the row (finger moves 60 px) does not flip it.
was = row.on; n0 = row.sets.length;
const cdp = await page.context().newCDPSession(page);
const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
await tp('touchStart', row.x, row.y);
for (let i = 1; i <= 6; i++) await tp('touchMove', row.x, row.y - i * 10);
await tp('touchEnd');
await page.waitForTimeout(1200);
row = await page.evaluate(ROW);
await check('a swipe over the switch does not flip it', row && row.on === was && row.sets.length === n0, row);

// 4. Mouse click and Enter still flip it, once each.
was = row.on; n0 = row.sets.length;
await page.mouse.click(row.x, row.y);
row = await stable(page, ROW, null, { max: 6000, until: (r) => r && r.on !== was });
await page.waitForTimeout(800);
row = await page.evaluate(ROW);
await check('MOUSE click on the switch flips it once', row && row.on !== was && row.sets.length === n0 + 1, row);
was = row.on; n0 = row.sets.length;
await page.evaluate(() => {
  const S = window.casoraPopup.surface;
  const sw = window.__pierce('[data-casora-wasteout]', S).find((x) => x.getBoundingClientRect().width > 0);
  sw.focus();
});
await page.keyboard.press('Enter');
row = await stable(page, ROW, null, { max: 6000, until: (r) => r && r.on !== was });
await check('Enter on the switch flips it once', row && row.on !== was && row.sets.length === n0 + 1, row);
await finish();
