// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/01-basis.js#_casoraHeaderReady,_casoraHeaderTick
// @deckt: custom_components/casora/scripts/smart-row.js#bootPending,headerPending,huiRoot,slimNavConfig,_bootSetup,_bootRelease
// Phone page load: hold the real kiosk header tick until other boot work settles, then measure visible movement.
import { open, casoraDashboard, check, need, finish, usePage, BASE } from './lib.mjs';

const dash = await casoraDashboard((d) => d.url === (process.env.CASORA_QA_DASH || 'qa-arbeit')) ||
  await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard and phone dashboard', dash && dash.phone);
const kiosk = dash?.phone?.config?.kiosk_mode;
const hideHeader = kiosk?.mobile_settings?.hide_header ?? kiosk?.hide_header;
await need('phone dashboard hides the kiosk header', hideHeader === true, { hideHeader });
const firstView = dash.phone.config.views[0].path || '0';

const size = { width: 393, height: 852, mobile: true, touch: true };
const { page, context } = await open(size);
usePage(page);
await context.addInitScript(() => {
  const headerRoot = () => document.querySelector('home-assistant')?.shadowRoot
    ?.querySelector('home-assistant-main')?.shadowRoot
    ?.querySelector('partial-panel-resolver ha-panel-lovelace')?.shadowRoot?.querySelector('hui-root');
  const visibleTile = (w) => {
    const card = w.firstElementChild;
    const ha = card?.localName === 'button-card' && card.shadowRoot?.querySelector('ha-card');
    return ha && ha.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? ha : null;
  };
  window.__headerTileTrace = {
    headerRoot, visibleTile,
    styleSeen: false, frames: 0, moved: 0, writerIntervals: 0, writerRuns: 0, readinessChanges: 0,
    firstVisible: new Map(),
    writerCallback: null, beforeWriter: null, bootAtWriter: null, coveredTiles: 0,
    visibleBeforeWriter: 0, visibleAfterWriter: new Set(), compared: new Set(), movements: [],
  };
  window.addEventListener('casora-header-readiness-changed', () => window.__headerTileTrace.readinessChanges++);
  const nativeInterval = window.setInterval;
  window.setInterval = function (fn, delay, ...args) {
    const legacyHeaderTick = !window._casoraHeaderTick && typeof fn === 'function'
      && Function.prototype.toString.call(fn).includes('want(hr)')
      && Function.prototype.toString.call(fn).includes('root()');
    if (delay === 300 && (fn === window._casoraHeaderTick || legacyHeaderTick)) {
      window.__headerTileTrace.writerIntervals++;
      const held = function (...callArgs) {
        if (!window.__allowHeaderWriter) return;
        if (!window.__headerTileTrace.writerRuns++) {
          const rows = [...(window._casoraSmartRows || [])].filter((r) => r.isConnected);
          window.__headerTileTrace.bootAtWriter = rows.filter((r) => r.hasAttribute('casora-boot')).length;
          const veiled = rows.flatMap((r) => (r._wrappers || []).filter((w) =>
            w.dataset.bootVeil === '1' && w.firstElementChild?.localName === 'button-card'));
          window.__headerTileTrace.coveredTiles = veiled.length;
          window.__headerTileTrace.beforeWriter = veiled.map((w) => {
            const rect = w.getBoundingClientRect();
            const inViewport = rect.width && rect.height && rect.right > 0 && rect.left < innerWidth
              && rect.bottom > 0 && rect.top < innerHeight;
            return inViewport
              ? { w, top: rect.top, left: rect.left, visible: !!window.__headerTileTrace.visibleTile(w) }
              : null;
          }).filter(Boolean);
          window.__headerTileTrace.visibleBeforeWriter = window.__headerTileTrace.beforeWriter
            .filter((tile) => tile.visible).length;
        }
        return fn.apply(this, callArgs);
      };
      window.__headerTileTrace.writerCallback = held;
      return nativeInterval.call(this, held, delay, ...args);
    }
    return nativeInterval.call(this, fn, delay, ...args);
  };
  window.__allowHeaderWriter = false;
  const frame = () => {
    const hr = window.__headerTileTrace.headerRoot();
    const trace = window.__headerTileTrace;
    if (hr?.shadowRoot?.getElementById('casora-hide-header')) {
      trace.styleSeen = true;
      trace.frames++;
    }
    for (const row of [...(window._casoraSmartRows || [])].filter((r) => r.isConnected)) {
      for (const w of row._wrappers || []) {
        const rect = w.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        if (trace.styleSeen && trace.beforeWriter) {
          const before = trace.beforeWriter.find((x) => x.w === w);
          const visible = before && trace.visibleTile(w);
          if (visible) trace.visibleAfterWriter.add(w);
          if (visible && !trace.compared.has(w)) {
            const start = before.visible ? before : trace.firstVisible.get(w);
            if (before.visible || start) {
              trace.compared.add(w);
              const dx = Math.round(rect.left - start.left), dy = Math.round(rect.top - start.top);
              if (Math.abs(dx) >= 8 || Math.abs(dy) >= 8) {
                trace.moved++;
                if (trace.movements.length < 8) trace.movements.push({ dx, dy });
              }
            } else {
              trace.firstVisible.set(w, { top: rect.top, left: rect.left });
            }
          }
        }
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});

await page.goto(`${BASE}/${dash.phone.url}/${firstView}`, { waitUntil: 'commit' });
const registered = await page.waitForFunction(() => window._casoraHeaderGuard &&
  window.__headerTileTrace?.writerIntervals === 1, null,
{ timeout: 60000, polling: 50 }).then(() => true, () => false);
if (registered) await page.waitForFunction(() => window._casoraLocalLoaded &&
  ([...(window._casoraSmartRows || [])].some((r) => r.isConnected && (r._wrappers || [])
    .some((w) => window.__headerTileTrace.visibleTile(w))) ||
   [...(window._casoraSmartRows || [])].some((r) => r.isConnected && r.hasAttribute('casora-boot') &&
    (r._wrappers || []).some((w) => w.dataset.bootVeil === '1' && w.firstElementChild))),
null, { timeout: 10000, polling: 50 }).catch(() => {});
const held = await page.evaluate(() => ({
  intervals: window.__headerTileTrace.writerIntervals,
  styleSeen: window.__headerTileTrace.styleSeen,
  headerReady: window._casoraHeaderReady?.(window.__headerTileTrace.headerRoot()),
}));
const released = registered && held.intervals === 1 && !held.styleSeen
  && (held.headerReady === false || held.headerReady === undefined);
if (released) await page.evaluate(() => {
  window.__allowHeaderWriter = true;
  window.__headerTileTrace.writerCallback();
});
const ready = released && await page.waitForFunction(() => {
  if (!window.__headerTileTrace?.styleSeen) return false;
  const rows = [...(window._casoraSmartRows || [])].filter((r) => r.isConnected);
  const shown = rows.flatMap((r) => r._wrappers || []).filter((w) =>
    !!window.__headerTileTrace.visibleTile(w));
  return shown.length >= 1 && window.__headerTileTrace?.styleSeen;
}, null, { timeout: 15000, polling: 50 }).then(() => true, () => false);
const sampled = ready && await page.waitForFunction(() => (window.__headerTileTrace?.frames || 0) >= 10,
  null, { timeout: 5000, polling: 50 }).then(() => true, () => false);
const trace = await page.evaluate(() => ({
  styleSeen: window.__headerTileTrace?.styleSeen,
  readinessChanges: window.__headerTileTrace?.readinessChanges || 0,
  sampledFrames: window.__headerTileTrace?.frames || 0,
  writerIntervals: window.__headerTileTrace?.writerIntervals || 0,
  writerRuns: window.__headerTileTrace?.writerRuns || 0,
  writerAllowed: window.__allowHeaderWriter === true,
  guard: !!window._casoraHeaderGuard,
  coveredTiles: window.__headerTileTrace?.coveredTiles || 0,
  bootAtWriter: window.__headerTileTrace?.bootAtWriter,
  beforeWriterTiles: window.__headerTileTrace?.beforeWriter?.length || 0,
  visibleBeforeWriter: window.__headerTileTrace?.visibleBeforeWriter || 0,
  visibleAfterWriterTiles: window.__headerTileTrace?.visibleAfterWriter?.size || 0,
  comparedTiles: window.__headerTileTrace?.compared?.size || 0,
  headerReady: window._casoraHeaderReady?.(window.__headerTileTrace.headerRoot()),
  moved: window.__headerTileTrace?.moved || 0,
  movements: window.__headerTileTrace?.movements || [],
}));
const stabilityEvidence = trace.beforeWriterTiles > 0 && trace.visibleAfterWriterTiles > 0
  && trace.comparedTiles === trace.visibleAfterWriterTiles;
await check('phone: real kiosk header writer runs before covered tiles reveal, without moving them 8 px or more',
  sampled && trace.styleSeen && trace.writerIntervals === 1 && trace.coveredTiles >= 1
    && (trace.headerReady === true || trace.headerReady === undefined) && stabilityEvidence && trace.moved === 0,
  { ...trace, stabilityEvidence, writerWasHeld: held.intervals === 1 && !held.styleSeen });

await page.goto(`${BASE}/${dash.phone.url}/${firstView}?disable_km`, { waitUntil: 'commit' });
const visibleWriter = await page.waitForFunction(() => window._casoraHeaderGuard &&
  window.__headerTileTrace?.writerIntervals === 1, null, { timeout: 60000, polling: 50 })
  .then(() => true, () => false);
if (visibleWriter) await page.evaluate(() => {
  window.__allowHeaderWriter = true;
  window.__headerTileTrace.writerCallback();
});
const visibleHeader = visibleWriter && await page.waitForFunction(() => {
  const hr = window.__headerTileTrace.headerRoot();
  const header = hr?.shadowRoot?.querySelector('.header');
  return !!header && !window.__headerTileTrace?.styleSeen && getComputedStyle(header).display !== 'none';
}, null, { timeout: 15000, polling: 50 }).then(() => true, () => false);
const headerState = await page.evaluate(() => {
  const hr = window.__headerTileTrace.headerRoot();
  const header = hr?.shadowRoot?.querySelector('.header');
  return { styleSeen: window.__headerTileTrace?.styleSeen, headerDisplay: header && getComputedStyle(header).display };
});
await check('phone with kiosk header visible: header remains rendered', visibleHeader, headerState);
const changeOn = await page.evaluate(() => {
  const prior = window.__headerTileTrace.readinessChanges;
  history.replaceState(null, '', location.pathname + location.hash);
  return prior;
});
const headerHiddenAfterFlip = await page.waitForFunction((prior) => {
  const root = window.__headerTileTrace.headerRoot();
  return !!root?.shadowRoot?.getElementById('casora-hide-header')
    && window.__headerTileTrace.readinessChanges > prior
    && window._casoraHeaderReady?.(root) === true;
}, changeOn, { timeout: 5000, polling: 50 }).then(() => true, () => false);
await check('phone kiosk hide intent becoming active updates header readiness', headerHiddenAfterFlip,
  await page.evaluate(() => ({
    readinessChanges: window.__headerTileTrace.readinessChanges,
    ready: window._casoraHeaderReady?.(window.__headerTileTrace.headerRoot()),
  })));

const changeOff = await page.evaluate(() => {
  const prior = window.__headerTileTrace.readinessChanges;
  history.replaceState(null, '', location.pathname + '?disable_km' + location.hash);
  return prior;
});
const headerVisibleAfterFlip = await page.waitForFunction((prior) => {
  const root = window.__headerTileTrace.headerRoot();
  const header = root?.shadowRoot?.querySelector('.header');
  return !root?.shadowRoot?.getElementById('casora-hide-header')
    && window.__headerTileTrace.readinessChanges > prior
    && window._casoraHeaderReady?.(root) === true
    && header && getComputedStyle(header).display !== 'none';
}, changeOff, { timeout: 5000, polling: 50 }).then(() => true, () => false);
await check('phone kiosk hide intent becoming inactive updates header readiness', headerVisibleAfterFlip,
  await page.evaluate(() => ({
    readinessChanges: window.__headerTileTrace.readinessChanges,
    ready: window._casoraHeaderReady?.(window.__headerTileTrace.headerRoot()),
  })));

await finish();
