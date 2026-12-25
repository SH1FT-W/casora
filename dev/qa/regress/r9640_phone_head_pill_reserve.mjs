// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/filter-overlay.js#_ensureDashboardHeader, custom_components/casora/scripts/local/41-display-diag.js#layout,collect,format, custom_components/casora/scripts/local/04-navigation.js#_syncDock,connectedCallback
// Reported (#309, iPhone 440×796, Casora Glas, English): on the phone's Home the head capsule (bell, Assist, ⋯) at the
// top right lay over the weather next to the title; the display diagnosis said "overlap: none". In the Casora designs
// the capsule moves into the bottom nav bar and the design shrinks the head's reserve above the title to 8px. Where it
// stays at the top (phone without the bottom bar), filter-overlay.js shows it after 3 s and sets the reserve back to
// 52px – inline on <html>, where casora-theme.js's :root rule (!important, since 26.10) beat it: the head stayed at 8px.
// Also seen in a test home, phone size with the bottom bar: a large empty band above the title (title at 56px, reserve
// still 52px although the bar is there). Expected with the bar: title under 40px.
// Expected, on WebKit at 440×796 and 393×852 (DPR 3, touch, iPhone UA), Casora Glas light, English, phone layout with
// the bottom bar left out of the config (only in the browser, nothing saved): the capsule at the top covers neither
// the weather nor the title, and the diagnosis reports "head_pill: top" and no head_pill overlap. With the bar (440):
// the capsule sits in the bar and the head keeps its small reserve (title near the top).
// The late case (browser only, nothing saved): the bar docks only after filter-overlay's 3 s timer has set 52px
// !important (LATE_DOCK holds the bar's capsule answer back until then). The title must still end near the top.
// R9640_SHOTS=<dir>: saves the top of the 440×796 Home (with and without the bar).
import { open, usePage, casoraDashboard, dashboard, check, need, finish } from './lib.mjs';

const dash = await casoraDashboard((d) => true);
await need('Casora dashboard with a phone layout', dash && dash.phone);
const phoneUrl = dash.phone.url + '/' + (dash.phone.config.views[0].path || '0');
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';
const SHOTS = process.env.R9640_SHOTS || '';

// Leaves the bottom nav bar (custom:casora-mobile-nav) out of the dashboard config the browser receives.
const NO_NAV = () => {
  const strip = (o) => {
    if (Array.isArray(o)) return o.filter((x) => !(x && x.type === 'custom:casora-mobile-nav')).map(strip);
    if (o && typeof o === 'object') Object.keys(o).forEach((k) => { o[k] = strip(o[k]); });
    return o;
  };
  const pend = new Set();
  const Orig = window.WebSocket;
  window.WebSocket = class extends Orig {
    send(d) {
      if (typeof d === 'string' && d.indexOf('"lovelace/config"') > -1) { try { pend.add(JSON.parse(d).id); } catch (e) { /* plain */ } }
      return super.send(d);
    }
    addEventListener(t, fn, o) {
      if (t !== 'message') return super.addEventListener(t, fn, o);
      return super.addEventListener(t, (ev) => {
        let d = null;
        try { d = JSON.parse(ev.data); } catch (e) { return fn.call(this, ev); }
        let hit = false;
        (Array.isArray(d) ? d : [d]).forEach((m) => { if (m && pend.has(m.id) && m.result) { strip(m.result); hit = true; } });
        return fn.call(this, hit ? new MessageEvent('message', { data: JSON.stringify(d) }) : ev);
      }, o);
    }
  };
};

// The slow-load case (browser only): the bar gets the head capsule only after filter-overlay's 3 s timer has set 52px !important.
const LATE_DOCK = () => {
  let real = null;
  const timerRan = () => {
    const s = document.documentElement.style;
    if (s.getPropertyValue('--casora-mhead-reserve').trim() === '52px' && s.getPropertyPriority('--casora-mhead-reserve') === 'important') window.__timerFirst = true;
    return window.__timerFirst === true;
  };
  Object.defineProperty(window, '_casoraChromeHost', { configurable: true,
    get: () => real && (() => (timerRan() ? real() : null)), set: (fn) => { real = fn; } });
};

// Capsule holder, title and weather of the phone head, in the window.
const MEASURE = () => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0
    ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null; };
  const wx = window.__pierce('button-card').find((b) => [].concat((b._config || {}).template || []).includes('casora_mobile_weather'));
  const sr = wx && wx.shadowRoot;
  const host = window._casoraChromeHost && window._casoraChromeHost();
  const inBar = !!(host && host.parentNode && host.parentNode.classList && host.parentNode.classList.contains('hmn-dock'));
  return { pill: R(host), inBar, pillVis: host ? getComputedStyle(host).visibility : null,
    title: R(sr && sr.querySelector('#name')), weather: R(sr && sr.querySelector('#weather')),
    reserve: getComputedStyle(document.documentElement).getPropertyValue('--casora-mhead-reserve').trim() };
};
const hits = (a, b) => !!(a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1);

async function home(w, h, noNav, late = false) {
  const o = await open({ width: w, height: h, mobile: true, safari: true, scale: 3, dark: false, theme: 'Casora Glas',
    locale: 'en-US', lang: 'en', userAgent: UA });
  const { page } = o;
  usePage(page);
  await page.addInitScript(() => { try { localStorage.setItem('casora_mobile_filter', 'all'); } catch (e) { /* none */ } });
  if (noNav) await page.addInitScript(NO_NAV);
  if (late) await page.addInitScript(LATE_DOCK);
  await dashboard(page, phoneUrl);
  // Without the bar the capsule shows after filter-overlay's 3 s; with it, it docks. Wait for either, then settle.
  await page.waitForFunction((noNav) => {
    const host = window._casoraChromeHost && window._casoraChromeHost();
    if (!host) return false;
    const inBar = host.parentNode && host.parentNode.classList && host.parentNode.classList.contains('hmn-dock');
    return noNav ? !inBar && getComputedStyle(host).visibility !== 'hidden' : !!inBar;
  }, noNav, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  return o;
}

async function shotTop(page, name) {
  if (!SHOTS) return;
  await page.evaluate(() => { window.scrollTo(0, 0); document.scrollingElement && (document.scrollingElement.scrollTop = 0); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + '/' + name + '.png' }).catch(() => {});
}

for (const [w, h] of [[440, 796], [393, 852]]) {
  const tag = `${w}×${h} without the bar`;
  const o = await home(w, h, true);
  const m = await o.page.evaluate(MEASURE);
  await need(`${tag}: capsule shown at the top, title and weather measured`, m.pill && !m.inBar && m.title && m.weather, m);
  await check(`${tag}: the capsule does not cover the weather`, !hits(m.pill, m.weather), m);
  await check(`${tag}: the capsule does not cover the title`, !hits(m.pill, m.title), m);
  const diag = await o.page.evaluate(() => window._casoraDisplayDiag.format(window._casoraDisplayDiag.measure()));
  const line = (k) => (diag.split('\n').find((l) => l.startsWith(k + ': ')) || '');
  await check(`${tag}: the diagnosis names the capsule at the top`, /^head_pill: top · reserve \d+px$/.test(line('head_pill')), line('head_pill'));
  await check(`${tag}: the diagnosis reports no capsule overlap`, !/head_pill_over/.test(line('overlap')), line('overlap'));
  if (w === 440) await shotTop(o.page, 'home-440x796-without-bar');
  await o.browser.close();
}

for (const late of [false, true]) {
  const tag = `440×796 with the bar${late ? ', docking after the 3 s timer' : ''}`;
  const o = await home(440, 796, false, late);
  if (late) {
    const tf = await o.page.evaluate(() => window.__timerFirst);
    await check(`${tag}: the timer had set 52px !important before the bar docked`, tf === true, tf);
  }
  const m = await o.page.evaluate(MEASURE);
  await need(`${tag}: capsule and title measured`, m.pill && m.title, m);
  await check(`${tag}: the capsule sits in the bottom bar`, m.inBar && m.pill.t > 796 / 2, m);
  await check(`${tag}: the head keeps its small reserve (title near the top)`, m.title.t < 40, m);
  if (!late) await shotTop(o.page, 'home-440x796-with-bar');
  await o.browser.close();
}

await finish();
