// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#paint,html,mount
// Screensaver on a real page: a new minute changes the picture in place (no element is built again, the hands and a
// photo's pan keep running), another picture fades over and leaves exactly one behind; the sun stays round on a tall
// screen; no text of the month or the week is cut on the usual tablets.
import { open, usePage, dashboard, studioDashboard, check, need, finish } from './lib.mjs';

const dash = await studioDashboard();
await need('Dashboard', dash);
const { page } = await open({ width: 1280, height: 800, dark: false });
usePage(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await dashboard(page, dash);
await page.waitForFunction(() => !!(window._casoraSaver && window._casoraSaver.paint && window._casoraSaver.sample), null, { timeout: 60000 }).catch(() => {});
await page.evaluate(() => {
  const S = window._casoraSaver, hass = document.querySelector('home-assistant').hass;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;container-type:size;overflow:hidden';
  document.body.append(host);
  window.__sv = { host, draw: (kind, ms, extra) => { S.css && S.css(); S.paint(host, S.html(kind, S.sample(S.context({ hass, now: new Date(ms), vars: {}, sun: null, rooms: [], cals: [], events: [], bins: [], daily: [], hourly: [], media: null, energy: null, bell: [], people: [], cams: [], wx: null, kind, ...extra })))); } };
});
const T0 = Date.UTC(2026, 10, 20, 12, 41);
const same = await page.evaluate((t) => { const s = window.__sv; s.draw('wetter', t); const a = s.host.querySelector('.cs-sv'), c = s.host.querySelector('.cs-curve'), before = a.textContent;
  s.draw('wetter', t + 60000); return { root: a === s.host.querySelector('.cs-sv'), curve: !!c && c === s.host.querySelector('.cs-curve'), text: before !== a.textContent, n: s.host.children.length }; }, T0);
await check('a new minute: same elements, new digits', same.root && same.curve && same.text && same.n === 1, JSON.stringify(same));
const fade = await page.evaluate(async (t) => { const s = window.__sv; s.draw('kalender', t); const during = [...s.host.children].map((x) => x.dataset.kind); s.draw('woche', t); const again = s.host.children.length;
  await new Promise((r) => setTimeout(r, window._casoraSaver.FADE_MS + 400)); return { during, again, after: [...s.host.children].map((x) => x.dataset.kind) }; }, T0);
await check('another picture fades over: the new one first, two at most, one left', fade.during.join() === 'kalender,wetter' && fade.again === 2 && fade.after.join() === 'woche', JSON.stringify(fade));

for (const [w, h] of [[1280, 800], [800, 1280], [1024, 768], [768, 1024]]) {
  await page.setViewportSize({ width: w, height: h });
  const r = await page.evaluate(async (t) => { const s = window.__sv, out = {}; const rest = () => new Promise((ok) => setTimeout(ok, window._casoraSaver.FADE_MS + 300));
    const now = new Date(t); s.draw('himmel', t, { sun: { rise: t - 5 * 3600000, set: t + 3 * 3600000 } }); await rest();
    const b = s.host.querySelector('.cs-sun').getBoundingClientRect(); out.sun = +(b.width / b.height).toFixed(3);
    const ev = []; for (let d = 0; d < 6; d++) for (let i = 0; i < 5; i++) { const at = +new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 14 + i, 30); ev.push({ title: 'Fußballtraining ' + i, start: at, end: at + 3600000, allDay: false, cal: 'calendar.x' }); }
    out.cut = [];
    for (const k of ['kalender', 'woche']) { s.draw(k, t, { events: ev, cals: ['calendar.x'] }); await rest();
      s.host.querySelectorAll('.cs-kd, .cs-col').forEach((x) => { if (x.scrollHeight - x.clientHeight > 2) out.cut.push(k + ' ' + (x.scrollHeight - x.clientHeight)); }); }
    return out; }, T0);
  await check(`${w}x${h}: the sun is round, month and week uncut`, Math.abs(r.sun - 1) < 0.02 && r.cut.length === 0, JSON.stringify(r).slice(0, 300));
}
await page.evaluate(() => window.__sv.host.remove());
await check('no page errors', errors.length === 0, errors.join(' | '));
await finish();
