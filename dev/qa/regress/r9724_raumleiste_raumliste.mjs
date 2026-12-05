// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/casora-core.js#_homeTap,_roomItems,casoraTap custom_components/casora/scripts/local/04-navigation.js#casoraRoomSheet,casoraRoomFloors,casoraGroupRoomItems,_openSheet,_closeMenu
// Issue #224 (Birdy2019): on the tablet and display dashboards Home in the room bar should open the room list like
// the phone does, much faster than scrolling the bar with many rooms; the bar stays. Rooms grouped by HA floors (#157).
// Expected on a touch tablet (iPad, 1180x820, Casora theme, finger taps with page.touchscreen.tap):
//  1. in a room, a tap on Home goes Home (as before), no list
//  2. on Home, a tap on Home opens the phone's room sheet below the Home button, inside the screen: one row per room
//     of the bar, a heading per floor in HA's order (Obergeschoss before Erdgeschoss here), rooms without a floor last
//     under "Weitere Räume"; the bar itself is unchanged (still scrolls)
//  3. a tap on a room row goes to that room and closes the list; a tap beside the list closes it
//  4. keyboard: Enter on Home (on Home) opens the list with focus on the first row, Escape closes it and gives the
//     focus back to Home
// Floors and the rooms' areas are made up in this browser only (hass.floors/hass.areas through _updateHass), nothing
// goes to HA. Red before #224: a tap on Home while on Home did nothing.
process.env.CASORA_THEME = process.env.CASORA_THEME || 'Casora';
import { open, usePage, ready, casoraDashboards, check, need, finish } from './lib.mjs';

const all = await casoraDashboards();
const want = process.env.CASORA_QA_DASH;
const dash = all.filter((d) => !d.mobile).sort((a, b) => ((b.url === want) - (a.url === want))
  || (b.config.views || []).length - (a.config.views || []).length)[0];
await need('Casora dashboard with several rooms', dash && (dash.config.views || []).length >= 4, all.map((d) => d.url));
const homeUrl = '/' + dash.url + '/' + ((dash.config.views[0] || {}).path || '0');
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const { page } = await open({ width: 1180, height: 820, mobile: true, touch: true, userAgent: IPAD_UA, dark: false, theme: 'Casora', scale: 1 });
usePage(page);
await ready(page, homeUrl, () => window.__pierce('casora-nav-bar').some((e) => e.getClientRects().length && e.shadowRoot.querySelector('.route.home')), 90000);
await page.waitForFunction(() => !!window._casoraLocalLoaded && !!window.casoraRoomSheet, null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

const NAV = `window.__pierce('casora-nav-bar').filter((e) => e.getClientRects().length)[0]`;
// Made-up floors: the first half of the bar's rooms on the ground floor, the rest upstairs, the last room without one.
const plan = await page.evaluate((NAV) => {
  const nav = eval(NAV), ha = document.querySelector('home-assistant'), h = ha.hass;
  const items = nav._roomItems();
  if (items.length < 3) return { n: items.length };
  const areas = { ...h.areas };
  const floors = { qa_og: { floor_id: 'qa_og', name: 'Obergeschoss', level: 1 }, qa_eg: { floor_id: 'qa_eg', name: 'Erdgeschoss', level: 0 } };
  const half = Math.ceil((items.length - 1) / 2), expect = { qa_eg: [], qa_og: [], none: [] };
  items.forEach((it, i) => {
    const f = i === items.length - 1 ? null : i < half ? 'qa_eg' : 'qa_og';
    let a = window.casoraRoomArea(h, it.names);
    if (!a) { a = 'qa_r9724_' + i; areas[a] = { area_id: a, name: it.label, floor_id: null }; }
    areas[a] = { ...areas[a], floor_id: f };
    expect[f || 'none'].push(it.label);
  });
  ha._updateHass({ areas, floors });
  return { n: items.length, expect };
}, NAV);
await need('room bar with at least three rooms', plan.n >= 3, plan);
await page.waitForTimeout(500);

const box = (sel) => page.evaluate(([NAV, sel]) => {
  const el = sel === 'home' ? eval(NAV).shadowRoot.querySelector('.route.home') : document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom };
}, [NAV, sel]);
const sheet = () => page.evaluate(() => {
  const m = document.querySelector('[data-casora-room-sheet]');
  if (!m || !m.classList.contains('open')) return null;
  const r = m.getBoundingClientRect();
  return { l: r.left, r: r.right, t: r.top, b: r.bottom,
    heads: [...m.querySelectorAll('.hmn-ghead')].map((x) => x.textContent.trim()),
    seq: [...m.querySelectorAll('.hmn-ghead, .hmn-item')].map((x) => (x.classList.contains('hmn-ghead') ? '#' : '') + x.textContent.trim()),
    rows: [...m.querySelectorAll('.hmn-item')].map((x) => x.textContent.trim()), focus: document.activeElement && document.activeElement.classList.contains('hmn-item') };
});
const tap = async (b) => { await page.touchscreen.tap(b.x, b.y); await page.waitForTimeout(700); };
const path = () => page.evaluate(() => location.pathname.replace(/\/+$/, ''));
const roomsScroll = () => page.evaluate((NAV) => { const r = eval(NAV).shadowRoot.querySelector('.rooms'); return r.scrollWidth - r.clientWidth; }, NAV);

// 1) In a room, Home goes Home.
const firstRoom = await page.evaluate((NAV) => { const b = eval(NAV).shadowRoot.querySelector('.rooms .route'); const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, NAV);
await tap(firstRoom);
await page.waitForTimeout(800);
const inRoom = await path();
await need('a room opens from the bar', inRoom !== homeUrl, inRoom);
await tap(await box('home'));
await page.waitForTimeout(800);
await check('in a room: a tap on Home goes Home (' + inRoom + ' → ' + (await path()) + ')', (await path()) === homeUrl, await path());
await check('in a room: no list after the tap on Home', !(await sheet()));

// 2) On Home, Home opens the list.
const over = await roomsScroll();
const home = await box('home');
await tap(home);
const s = await sheet();
await check('on Home: a tap on Home opens the room list', !!s, s);
if (s) {
  await check('list below the Home button, inside the screen', s.t >= home.b && s.l >= 0 && s.r <= 1180 && s.b <= 820, { s, home });
  await check('one row per room of the bar (' + s.rows.length + ')', s.rows.length === plan.n, s.rows);
  await check('floor headings in HA order, rest last: ' + s.heads.join(' | '),
    JSON.stringify(s.heads) === JSON.stringify(['Obergeschoss', 'Erdgeschoss', 'Weitere Räume']), s.heads);
  const want = ['#Obergeschoss', ...plan.expect.qa_og, '#Erdgeschoss', ...plan.expect.qa_eg, '#Weitere Räume', ...plan.expect.none];
  await check('rooms under their floor', JSON.stringify(s.seq) === JSON.stringify(want), { got: s.seq, want });
}
await check('the bar stays as it is (rooms row still scrolls the same)', (await roomsScroll()) === over, { over, now: await roomsScroll() });

// 3) A room row goes there and closes the list.
const target = plan.expect.qa_og[0];
const row = await page.evaluate((t) => { const b = [...document.querySelectorAll('[data-casora-room-sheet] .hmn-item')].find((x) => x.textContent.trim() === t);
  if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, target);
await need('row of ' + target, row);
await tap(row);
await page.waitForTimeout(900);
const there = await path();
const want3 = await page.evaluate(([NAV, t]) => { const el = eval(NAV)._els.find((e) => e.label.textContent === t); return el ? el.route.url.replace(/\/+$/, '') : null; }, [NAV, target]);
await check('a tap on "' + target + '" opens that room (' + there + ')', there === want3, { there, want3 });
await check('the list is closed after picking a room', !(await page.evaluate(() => document.querySelector('[data-casora-room-sheet]'))));

// A tap beside the list closes it.
await tap(await box('home'));
await page.waitForTimeout(800);
await tap(await box('home'));
await check('list open again on Home', !!(await sheet()));
await page.touchscreen.tap(1100, 760);
await page.waitForTimeout(700);
await check('a tap beside the list closes it, Home stays', !(await sheet()) && (await path()) === homeUrl);

// 4) Keyboard.
await page.keyboard.press('Tab');
await page.evaluate((NAV) => { window._casoraKbd = true; eval(NAV).shadowRoot.querySelector('.route.home').focus(); }, NAV);
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
const k = await sheet();
await check('keyboard: Enter on Home opens the list with the focus on a row', !!k && k.focus, k);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
const back = await page.evaluate((NAV) => { const nav = eval(NAV); return nav.shadowRoot.activeElement === nav.shadowRoot.querySelector('.route.home'); }, NAV);
await check('keyboard: Escape closes it and Home has the focus again', !(await sheet()) && back);

await finish();
