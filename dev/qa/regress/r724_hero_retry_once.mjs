// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/layout-offsets.js#initHeader,custom_components/casora/scripts/layout-offsets.js#heroPass,custom_components/casora/scripts/layout-offsets.js#heroSignature,custom_components/casora/scripts/layout-offsets.js#heroWatched,custom_components/casora/scripts/layout-offsets.js#setupHeaderObservers
// Measured on the test house (diagnosis of a stutter after a tab change): the Hero centering started a retry
// series (every 250 ms, up to 20 runs) after the load and after every tab change, and a second one beside it
// when a load pass or a turn came in. One tab change plus the load gave 39 runs and 354 ms of forced reflow.
// Expected: the Hero settles in a few runs and stops retrying; a new start request never adds a second series;
// a tile row that appears after a quiet second still gets the Hero fitted (the series waits for it, up to its cap).
// Counted, not timed: every Hero calculation reads the box of the badge container about three times (its own
// read and two visibility checks), so the limits are in reads: about 8 calculations pass, 22 or more do not.
import { open, casoraDashboard, dashboard, check, need, finish } from './lib.mjs';

const d = await casoraDashboard((x) => /casora_room/.test(JSON.stringify(x.config.views || [])));
await need('Casora dashboard with room card', d, null);
const views = (d.config.views || []).map((v, i) => v.path || String(i));
await need('dashboard with two views', views.length >= 2, views);

const { page, context } = await open({ width: 1440, height: 900, theme: 'Casora' });
await context.addInitScript(() => {
  let n = 0; window.__qaHero = () => n;
  const g = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'container' && this.querySelector(':scope > [id^="badges"]')) n++;
    return g.call(this);
  };
});

await dashboard(page, d.url + '/' + views[0]);
await page.waitForTimeout(6000); // load series over
const go = (v) => page.evaluate((u) => { history.pushState(null, '', u); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, '/' + d.url + '/' + v);
const heroTop = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hero-top').trim());

const n0 = await page.evaluate(() => window.__qaHero());
await go(views[1]);
await page.waitForTimeout(6000);
const runs = (await page.evaluate(() => window.__qaHero())) - n0;
await check(`one tab change: at most 24 container reads (about 8 calculations) in 6 s (${runs})`, runs > 0 && runs <= 24, runs);

// Where it settled is where a fresh calculation puts it.
const settled = await heroTop();
await page.evaluate(() => window.dispatchEvent(new Event('resize')));
await page.waitForTimeout(1500);
await check('the Hero stays where it settled after a new calculation', (await heroTop()) === settled, [settled, await heroTop()]);

// A second start request while a series runs (two location changes 200 ms apart, each also queues a start
// 400 ms later) must not add a second series: one series after the last start, a few calculations only.
// On the base every start adds its own 20-run series (about 120 reads).
await page.waitForTimeout(500);
const n1 = await page.evaluate(() => window.__qaHero());
await page.evaluate(() => {
  const fire = () => window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  fire(); setTimeout(fire, 200);
});
await page.waitForTimeout(6000);
const twice = (await page.evaluate(() => window.__qaHero())) - n1;
await check(`two location changes during a running series: at most 30 container reads in 6 s (${twice})`, twice > 0 && twice <= 30, twice);

// A tile row that is not there yet when the series would stop: the series keeps going until it is, so the Hero
// gets fitted for it. The row is hidden from the script (its scroll mode reads as unknown) for 2.5 s, then shown.
const settled2 = await heroTop();
const mask = (on) => page.evaluate((m) => {
  for (const row of window.__pierce('casora-smart-row')) {
    if (!row.__qaMask) {
      let real = row._scrollMode;
      row.__qaMask = { on: false };
      Object.defineProperty(row, '_scrollMode', { configurable: true, get() { return row.__qaMask.on ? undefined : real; }, set(v) { real = v; } });
    }
    row.__qaMask.on = m;
  }
}, on);
await mask(true);
await page.evaluate(() => window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })));
await page.waitForTimeout(2500);
const without = await heroTop();
await need('the Hero sits elsewhere without the tile row', without !== settled2, [settled2, without]);
await mask(false);
await page.waitForTimeout(1500);
await check('a tile row that appears late still gets the Hero fitted', (await heroTop()) === settled2, [settled2, await heroTop()]);

await finish();
