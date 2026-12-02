// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/layout-offsets.js#initHeader,custom_components/casora/scripts/layout-offsets.js#setupHeaderObservers
// Measured on the test house (diagnosis of a stutter after a tab change): the Hero centering started a retry
// series (every 250 ms, up to 20 runs) after the load and after every tab change, and a second one beside it
// when a load pass or a turn came in. One tab change plus the load gave 39 runs and 354 ms of forced reflow.
// Expected: the Hero settles in a few runs and stops retrying; a new start request never adds a second series.
// Counted, not timed: every Hero calculation reads the box of the badge container about three times (its own
// read and two visibility checks), so the limits are in reads: about 4 calculations pass, 22 or more do not.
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

// A series started by the turn pass while none runs does not multiply: one resize adds a few runs only.
const n1 = await page.evaluate(() => window.__qaHero());
await page.evaluate(() => window.dispatchEvent(new Event('resize')));
await page.waitForTimeout(3000);
const again = (await page.evaluate(() => window.__qaHero())) - n1;
await check(`one resize: at most 12 container reads in 3 s (${again})`, again <= 12, again);

await finish();
