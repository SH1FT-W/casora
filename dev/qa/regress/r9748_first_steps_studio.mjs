// @zustand: arbeit
// @deckt: custom_components/casora/panel/casora-panel-b-plus.js custom_components/casora/panel/casora-panel-b.js custom_components/casora/panel/casora-panel.js#_paintPhone,weatherNowOf
// First steps in the Studio (22.12.2026): the tour closed the tile someone came to edit from the phone, its last step
// pointed at nothing on the desktop, the phone preview showed Home while another room was edited, its title did nothing,
// and the Studio showed another temperature than the dashboard.
import { open, usePage, check, need, finish, ready } from './lib.mjs';

const go = async (o, url) => {
  const b = await open(o);
  usePage(b.page);
  await ready(b.page, url, () => { const p = window.__panel && window.__panel(); return !!(p && p._state && p.shadowRoot.querySelector('.miniroom, .miniphone')); });
  return b;
};
const phone = { width: 393, height: 852, mobile: true, dark: false };

{
  const { page, browser } = await go(phone, '/casora-studio/wohnzimmer?dash=qa-arbeit');
  await page.waitForTimeout(3000);
  const s = await page.evaluate(() => { const p = window.__panel(); return { room: p._roomLabel(p._state.compact.rooms[p._room]), filter: p._phoneFilter, title: (p.shadowRoot.querySelector('.mp-title') || {}).textContent }; });
  await check('phone: the preview shows the room being edited', s.room && String(s.filter || '').startsWith('room:'), s);
  await browser.close();
}
{
  const { page, browser } = await go(phone, '/casora-studio/home?dash=qa-arbeit');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const p = window.__panel(); if (p._bClose) p._bClose(); });
  await page.waitForTimeout(600);
  const t = await page.evaluate(() => (window.__panel().shadowRoot.querySelector('.mp-wtemp') || {}).textContent);
  await page.evaluate(() => window.__panel().shadowRoot.querySelector('.mp-name').click());
  await page.waitForTimeout(900);
  const open1 = await page.evaluate(() => ({ sel: window.__panel()._sel, sheet: window.__panel().classList.contains('binsp') }));
  await check('phone: a tap on the title opens Appearance', open1.sheet && open1.sel && open1.sel.key === 'Appearance', open1);
  await ready(page, '/qa-arbeit-mobile/home', () => window.__pierce('button-card').length > 5);
  await page.waitForTimeout(6000);
  const d = await page.evaluate(() => { const w = window.__pierce('button-card').find((b) => b._config && [].concat(b._config.template || []).includes('casora_weather') && b.getBoundingClientRect().width); return w && w.shadowRoot.querySelector('#name').textContent.trim(); });
  await check('the Studio shows the temperature of the dashboard', !!t && !!d && t === d, { studio: t, dashboard: d });
  await browser.close();
}
{
  // The phone's hold menu "Edit tile" on the very first visit: the tour runs, afterwards the tile is open.
  const { page, browser } = await go(phone, '/casora-studio/home?dash=qa-arbeit');
  await page.waitForTimeout(2500);
  const key = await page.evaluate(() => { const p = window.__panel(); const t = p._state.compact.rooms[p._room].tiles[0]; const k = p._tileKey(t); p._select({ group: 'tiles', key: k }); return k; });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__panel()._bIntro(true));
  await page.waitForTimeout(1500);
  await need('tour open', await page.evaluate(() => !!window.__panel().shadowRoot.querySelector('.bintro')));
  await page.evaluate(() => window.__panel().shadowRoot.querySelector('.bintro .bskip').click());
  await page.waitForTimeout(1200);
  const s = await page.evaluate(() => { const p = window.__panel(); return { sel: p._sel, sheet: p.classList.contains('binsp') }; });
  await check('phone: after the tour the tile is open again', s.sheet && s.sel && s.sel.key === key, s);
  await browser.close();
}
{
  const { page, browser } = await go({ width: 1440, height: 900, dark: false }, '/casora-studio/home?dash=qa-arbeit');
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__panel()._bIntro(true));
  await page.waitForTimeout(1000);
  for (let i = 0; i < 2; i++) { await page.evaluate(() => window.__panel().shadowRoot.querySelector('.bintro .bnext').click()); await page.waitForTimeout(500); }
  const s = await page.evaluate(() => { const r = window.__panel().shadowRoot, a = r.querySelector('.bspot').getBoundingClientRect(), d = r.querySelector('#donebtn').getBoundingClientRect(), c = r.querySelector('.bcoach').getBoundingClientRect(); return { spot: [a.left, a.right, a.width], done: [d.left, d.right], coach: [c.left, c.right] }; });
  await check('desktop: the last tour step points at Done', s.spot[2] > 20 && s.spot[0] <= s.done[0] && s.spot[1] >= s.done[1], s);
  await browser.close();
}
await finish();
