// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/18-ziele.js custom_components/casora/scripts/local/23-frigate.js custom_components/casora/scripts/local/47-media-extra.js custom_components/casora/scripts/casora-core.js#casoraTap
// #307: click-only tap targets inside popups, checked with a finger. A popup may cancel the touchend; Chromium on
// Android then sends no click and a click-only target does nothing (#306). Each target here is tapped with
// page.touchscreen.tap in touch Chromium (isMobile, hasTouch, Android user agent, 1280x800); the test counts whether
// the tap reached the target (a click, or the target's own touch path) and whether its action ran:
//   - „Gerät“ row on a sensor's measure page (18-ziele.js, data-casora-zdev) → device page
//   - Frigate camera popup: live picture (23-frigate.js casora-frigate-live .fr) → big live view
//   - Frigate detection: „Favorit“ (casora-frigate-clip .fv); recording: play/pause (casora-frigate-rec .pp)
//   - camera popup timeline strip (47-media-extra.js .ctl-strip) → nearest event shown
// Made-up states and registry entries only in the browser; the Frigate mock (dev/casora_mock/frigate.py) as in r531.
// R948_MEASURE=1: only print what reached the targets, no verdict (to measure the state before a fix).
import { open, casoraDashboard, dashboard, check, need, finish, stable, fakeStates, usePage, BASE } from './lib.mjs';
import { tokens } from '../ws.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TOUCH = { width: 1280, height: 800, mobile: true, touch: true, userAgent: ANDROID, dark: false };
const MEASURE = process.env.R948_MEASURE === '1';
const results = [];
const tok = await tokens();
const svc = (name, data) => fetch(BASE + '/api/services/casora_mock/' + name,
  { method: 'POST', headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) });
const dash = await casoraDashboard();
await need('a Casora dashboard', dash);

// Counts clicks that reach the element `window.__qaTarget` (set by locate) and notes whether the touchend was cancelled.
const arm = (page) => page.evaluate(() => {
  window.__qaTap = { clicks: 0, endCancelled: null };
  if (window.__qaTapArmed) return;
  window.__qaTapArmed = true;
  const hits = (ev) => window.__qaTarget && ev.composedPath().includes(window.__qaTarget);
  window.addEventListener('click', (ev) => { if (hits(ev)) window.__qaTap.clicks++; }, true);
  document.addEventListener('touchend', (ev) => { if (hits(ev)) window.__qaTap.endCancelled = ev.defaultPrevented; }, false);
});
// locate: in the page, finds the target, stores it in window.__qaTarget and returns its centre (or null).
const tapTarget = async (page, label, locate, arg, effect) => {
  await arm(page);
  let at = null;
  for (let i = 0; i < 20; i++) {   // sheets slide in: tap once the target stands still
    const a = await page.evaluate(locate, arg);
    if (a && at && Math.abs(a.x - at.x) < 1 && Math.abs(a.y - at.y) < 1) break;
    at = a; await page.waitForTimeout(250);
  }
  if (!at) return { label, found: false };
  const before = effect ? await page.evaluate(effect.read, arg) : null;
  await page.touchscreen.tap(at.x, at.y);
  let after = null;
  if (effect) after = await stable(page, effect.read, arg, { max: 5000, until: (v) => effect.done(before, v) });
  await page.waitForTimeout(600);
  const tap = await page.evaluate(() => window.__qaTap);
  const r = { label, found: true, clicks: tap.clicks, endCancelled: tap.endCancelled, acted: effect ? effect.done(before, after) : null, before, after };
  // Control: when the finger did nothing, a mouse click on the same spot must act (else the test aims wrong).
  // (After a pause: popup modules swallow a click shortly after a touchend as its echo.)
  if (effect && !r.acted) {
    await page.waitForTimeout(1500);
    await page.mouse.click(at.x, at.y);
    const m = await stable(page, effect.read, arg, { max: 5000, until: (v) => effect.done(before, v) });
    r.mouseActed = effect.done(before, m);
  }
  results.push(r);
  console.log('  measured ' + JSON.stringify(r).slice(0, 300));
  return r;
};
const verdict = async (r) => {
  if (MEASURE) return;
  if (!r.found) { await check(r.label + ': target found', false, r); return; }
  await check(r.label + ': a finger tap runs the action', r.acted === true, r);
};
const popupKey = () => {
  const p = window.casoraPopup;
  const e = p && p.element;
  return p && p.shown ? String((e && e._headerTitle && e._headerTitle.textContent) || '') + '|' + JSON.stringify((p.current || {})._frigView || '') : 'closed';
};

// ── 1. measure page: „Gerät“ row (standard design; Soft has no such row) ──
{
  const { page } = await open({ ...TOUCH, theme: 'default' });
  usePage(page);
  await dashboard(page, dash.url);
  const W = 'sensor.qa_r948_power';
  await fakeStates(page, { [W]: { state: '412', attributes: { friendly_name: 'QA Gerät Leistung', unit_of_measurement: 'W', state_class: 'measurement', device_class: 'power' } } }, { sticky: true });
  await page.evaluate((W) => {
    const ha = document.querySelector('home-assistant'), h = ha.hass;
    const area = Object.keys(h.areas || {})[0];
    ha._updateHass({ devices: { ...h.devices, qa_r948_dev: { id: 'qa_r948_dev', name: 'QA Gerät', model: 'QA 1', area_id: area } },
      entities: { ...h.entities, [W]: { entity_id: W, platform: 'qa', device_id: 'qa_r948_dev' } } });
  }, W);
  const opened = await page.evaluate((W) => !!(window._casoraZiele && window._casoraZiele.openMeasure(W, '24h', null)), W);
  await need('measure page opens', opened);
  const r = await tapTarget(page, 'measure page „Gerät“ row', () => {
    const S = window.casoraPopup && window.casoraPopup.surface;
    const n = S && window.__pierce('[data-casora-zdev]', S).find((x) => x.getBoundingClientRect().width > 0);
    if (!n) return null;
    window.__qaTarget = n;
    n.scrollIntoView({ block: 'center' });
    const b = n.getBoundingClientRect();
    return { x: b.x + Math.min(80, b.width / 3), y: b.y + b.height / 2 };
  }, null, { read: popupKey, done: (a, b) => !!b && b !== a });
  await verdict(r);
  await page.context().close();
}

// ── 2. Frigate: live picture, detection „Favorit“, recording play/pause ──
{
  await svc('frigate_proxy', { notifications: true, vod: true, reviews: true, stream: false, clips: true, streams: true, zuruecksetzen: true });
  const ID = 'camera.testhof';
  const { page } = await open({ ...TOUCH, theme: 'Casora' });
  usePage(page);
  await dashboard(page, dash.url, 3);
  await need('Frigate test camera (mock)', await page.evaluate((id) => !!document.querySelector('home-assistant').hass.states[id], ID));
  await page.evaluate(() => { try { sessionStorage.clear(); } catch (e) { /* none */ } });
  const openCamPopup = () => page.evaluate(async (id) => {
    const ha = document.querySelector('home-assistant');
    const h = await window.loadCardHelpers();
    let el = ha.shadowRoot.querySelector('.qa-r948');
    if (!el) {
      el = h.createCardElement({ type: 'custom:button-card', template: 'casora_frigate', entity: id, name: 'Hofkamera', variables: {} });
      el.classList.add('qa-r948');
      el.hass = ha.hass;
      el.style.cssText = 'position:fixed;left:400px;top:300px;width:290px;height:200px;z-index:99990;';
      ha.shadowRoot.appendChild(el);
      el._qaT = setInterval(() => { if (el.hass !== ha.hass) el.hass = ha.hass; }, 200);
      await new Promise((res) => setTimeout(res, 1500));
    }
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, ID);
  const tile = await openCamPopup();
  await page.touchscreen.tap(tile.x, tile.y);
  const live = await stable(page, () => {
    const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const el = pop && window.__pierce('casora-frigate-live', pop.shadowRoot)[0];
    return !!(el && el.shadowRoot && el.shadowRoot.querySelector('.fr'));
  }, null, { max: 20000, until: (v) => v });
  await need('Frigate popup with the live picture', live);
  let r;

  // A detection of this camera: open its page through the popup's own row hook (frigate-ev / frigate-rv).
  const detail = await page.evaluate(async (id) => {
    const F = window._casoraFrigate;
    const ha = document.querySelector('home-assistant');
    const c = F && F.find(ha.hass, id);
    if (!c) return 'no camera';
    for (let i = 0; i < 40; i++) {
      const rows = window.__pierce('[data-casora-mi^="frigate-ev:"], [data-casora-mi^="frigate-rv:"]', window.casoraPopup.surface || document);
      if (rows.length) {
        const mid = rows[0].getAttribute('data-casora-mi');
        (window._casoraMiHooks || []).some((fn) => fn(mid));
        return mid;
      }
      await new Promise((res) => setTimeout(res, 250));
    }
    return 'no detection row';
  }, ID);
  const clip = await stable(page, () => {
    const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const el = pop && window.__pierce('casora-frigate-clip', pop.shadowRoot)[0];
    return !!(el && el.shadowRoot && el.shadowRoot.querySelector('.fv'));
  }, null, { max: 15000, until: (v) => v });
  if (clip) {
    await page.waitForTimeout(1200);
    r = await tapTarget(page, 'Frigate detection „Favorit“', () => {
      const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
      const el = pop && window.__pierce('casora-frigate-clip', pop.shadowRoot)[0];
      const b0 = el && el.shadowRoot.querySelector('.fv');
      if (!b0) return null;
      window.__qaTarget = b0;
      b0.scrollIntoView({ block: 'center' });
      const b = b0.getBoundingClientRect();
      return b.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
    }, null, { read: () => {
      const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
      const el = pop && window.__pierce('casora-frigate-clip', pop.shadowRoot)[0];
      const b0 = el && el.shadowRoot.querySelector('.fv');
      return b0 ? b0.getAttribute('aria-pressed') + '|' + b0.className + '|' + b0.textContent.trim() : null;
    }, done: (a, b) => !!b && b !== a });
    await verdict(r);
  } else {
    results.push({ label: 'Frigate detection „Favorit“', found: false, why: detail });
    console.log('  measured Frigate detection page not reachable: ' + detail);
    if (!MEASURE) await check('Frigate detection page opens', false, detail);
  }

  // The recordings page (newest day with recordings), as the camera popup's „Aufnahmen“ row opens it.
  const rec = await page.evaluate((id) => (window._casoraFrigate.recView(id, null, null, null) ? 'ok' : 'recView refused'), ID);
  const recEl = await stable(page, () => {
    const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const el = pop && window.__pierce('casora-frigate-rec', pop.shadowRoot)[0];
    return !!(el && el.shadowRoot && el.shadowRoot.querySelector('.pp'));
  }, null, { max: 15000, until: (v) => v });
  if (recEl) {
    await page.waitForTimeout(1500);
    r = await tapTarget(page, 'Frigate recording play/pause', () => {
      const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
      const el = pop && window.__pierce('casora-frigate-rec', pop.shadowRoot)[0];
      const b0 = el && el.shadowRoot.querySelector('.pp');
      if (!b0) return null;
      window.__qaTarget = b0;
      b0.scrollIntoView({ block: 'center' });
      const b = b0.getBoundingClientRect();
      return b.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
    }, null, { read: () => {
      const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
      const el = pop && window.__pierce('casora-frigate-rec', pop.shadowRoot)[0];
      const b0 = el && el.shadowRoot.querySelector('.pp');
      const v = el && el._video;
      return b0 ? (b0.getAttribute('aria-label') || '') + '|' + b0.innerHTML.length + '|' + (v ? String(v.paused) : 'no video') + '|' + (el._wantPlay ? 1 : 0) : null;
    }, done: (a, b) => !!b && b !== a });
    await verdict(r);
  } else {
    results.push({ label: 'Frigate recording play/pause', found: false, why: rec });
    console.log('  measured Frigate recording page not reachable: ' + rec);
    if (!MEASURE) await check('Frigate recording page opens', false, rec);
  }

  // The camera popup again: its live picture opens the big live view.
  await page.evaluate(() => { const p = window.casoraPopup; if (p && p.shown) p.close(); });
  await page.waitForTimeout(1500);
  await page.touchscreen.tap(tile.x, tile.y);
  await stable(page, () => {
    const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const el = pop && window.__pierce('casora-frigate-live', pop.shadowRoot)[0];
    return !!(el && el.shadowRoot && el.shadowRoot.querySelector('.fr') && !(el._cfg && el._cfg.big));
  }, null, { max: 20000, until: (v) => v });
  await page.waitForTimeout(1500);
  r = await tapTarget(page, 'Frigate live picture', () => {
    const pop = window.__pierce('casora-popup').find((x) => x.hasAttribute('open'));
    const el = pop && window.__pierce('casora-frigate-live', pop.shadowRoot)[0];
    const fr = el && el.shadowRoot && el.shadowRoot.querySelector('.fr');
    if (!fr || (el._cfg && el._cfg.big)) return null;
    window.__qaTarget = fr;
    const b = fr.getBoundingClientRect();
    return b.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
  }, null, { read: popupKey, done: (a, b) => !!b && b !== a });
  await verdict(r);
  await page.context().close();
}

// ── 3. camera popup timeline (general camera popup, casora_camera) ──
{
  const { page } = await open({ ...TOUCH, theme: 'Casora' });
  usePage(page);
  await dashboard(page, dash.url, 3);
  const cam = await page.evaluate(() => {
    const h = document.querySelector('home-assistant').hass;
    const F = window._casoraFrigate;
    return Object.keys(h.states).find((id) => /^camera\./.test(id) && !(F && F.is && F.is(h, id))) || null;
  });
  await need('a non-Frigate camera in the test house', cam);
  // Today's events, made up in the browser: the timeline's sources and loader return them.
  await page.evaluate((cam) => {
    const C = window._casoraCamTimeline;
    const now = Date.now();
    C.sources = () => [{ id: 'binary_sensor.qa_r948_motion', kind: 'motion' }];
    C.media = () => null;
    C.load = (h, id, cb) => cb({ list: [{ at: now - 20 * 60000, kind: 'person' }, { at: now - 3 * 3600000, kind: 'motion' }, { at: now - 6 * 3600000, kind: 'motion' }] });
  }, cam);
  const opened = await page.evaluate(async (cam) => {
    const ha = document.querySelector('home-assistant');
    const h = await window.loadCardHelpers();
    const el = h.createCardElement({ type: 'custom:button-card', template: 'casora_camera', entity: cam, name: 'QA Kamera', variables: {} });
    el.hass = ha.hass;
    el.style.cssText = 'position:fixed;left:400px;top:300px;width:290px;height:200px;z-index:99990;';
    ha.shadowRoot.appendChild(el);
    await new Promise((res) => setTimeout(res, 1500));
    el.addEventListener('hass-action', (ev) => { const act = ev.detail && ev.detail.config && ev.detail.config.tap_action;
      if (act && act.casora_popup && window.casoraPopup) { ev.stopPropagation(); window.casoraPopup.open(Object.assign({}, act.casora_popup, { src: el })); } }, { capture: true, once: true });
    el._handleAction({ detail: { action: 'tap' } }, { isIcon: false });
    for (let i = 0; i < 40; i++) {
      if (window.casoraPopup && window.casoraPopup.surface && window.__pierce('.ctl-strip', window.casoraPopup.surface).length) return true;
      await new Promise((res) => setTimeout(res, 250));
    }
    return false;
  }, cam);
  if (opened) {
    await page.waitForTimeout(1000);
    const r = await tapTarget(page, 'camera popup timeline strip', () => {
      const s = window.__pierce('.ctl-strip', window.casoraPopup.surface).find((x) => x.getBoundingClientRect().width > 0);
      if (!s) return null;
      window.__qaTarget = s;
      s.scrollIntoView({ block: 'center' });
      const m = [...s.querySelectorAll('.ctl-m')].pop();   // the oldest mark: not the one selected at first
      const b = (m || s).getBoundingClientRect();
      return { x: b.x + b.width / 2, y: s.getBoundingClientRect().y + s.getBoundingClientRect().height / 2 };
    }, null, { read: () => {
      const s = window.__pierce('.ctl-strip', window.casoraPopup.surface)[0];
      const sel = s && s.querySelector('.ctl-m.sel');
      const t = s && s.parentNode.querySelector('.ctl-t');
      return (sel ? sel.getAttribute('data-at') : 'none') + '|' + (t ? t.textContent : '');
    }, done: (a, b) => !!b && b !== a });
    await verdict(r);
  } else {
    results.push({ label: 'camera popup timeline strip', found: false, why: 'timeline not shown' });
    console.log('  measured camera popup timeline not shown');
    if (!MEASURE) await check('camera popup shows the timeline', false);
  }
  await page.context().close();
}
if (MEASURE) { console.log('RESULTS ' + JSON.stringify(results.map((r) => ({ label: r.label, found: r.found, clicks: r.clicks, endCancelled: r.endCancelled, acted: r.acted, mouseActed: r.mouseActed })))); await check('measured', true); }
await finish();
