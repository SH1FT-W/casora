// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/05-weich-mehr.js#flowE1,flowE1Dots,flowE1Paths
// Reported (#308, second round, iPhone SE, 375 px wide): the dots of the energy flow run beside their lines, not on
// them. Cause: below 393 px the stage is scaled down, and the dots moved by translate() in percent of their own
// size; WebKit takes that percent of the dot's box snapped to device pixels (5.74 px becomes 5.5 or 6 px), which is
// 4 % off: 6 px in the middle of the stage. Chromium was right.
// Expected: over a full cycle every dot of every line (also the bent ones, also the lines without power, whose dots
// run hidden) lies on its line, under 1 px away: WebKit at 375, 320 and 393 px (device scale 2) and at 360 and 344 px
// (scale 3), Chromium at 375 px; also after the popup got narrower while open. With reduced motion the dots are not
// shown (as before). Without container query units (the cqw declarations taken out in the page) the percent way is
// still there: Chromium keeps the dots on the lines, the stage keeps its size.
// The whole matrix (more widths, scales, a turned phone, tablet, desktop): node dev/qa/energiefluss-punkte.mjs
// The sensors exist only in the browser (invented ids), nothing is saved.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, usePage } from './lib.mjs';
import { flowIds, flowStates, openFlow, closeFlow, measureFlow, dropCqw } from '../energiefluss-punkte.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const ID = flowIds('r9737');
const onLines = (m) => !!m && m.lines.length === 6 && m.dots >= 12 && m.samples >= 100 && m.max < 1;

for (const [tag, o, widths] of [
  ['WebKit @2', { mobile: true, scale: 2, safari: true }, [375, 320, 393]],
  ['WebKit @3', { mobile: true, scale: 3, safari: true }, [360, 344]],
  ['Chromium @2', { mobile: true, scale: 2 }, [375]],
]) {
  const { page, browser } = await open({ ...o, width: widths[0], height: 667 });
  usePage(page);
  await dashboard(page, dash.url, 3);
  await fakeStates(page, flowStates(ID), { sticky: true });
  for (const [i, w] of widths.entries()) {
    if (i) { await closeFlow(page); await page.setViewportSize({ width: w, height: 667 }); await page.waitForTimeout(600); }
    const n = await openFlow(page, ID);
    await need(tag + ' ' + w + ': the energy flow in the popup', n >= 3, n);
    const m = await measureFlow(page);
    console.log('  ' + tag + ' ' + w + ' ' + JSON.stringify(m));
    await check(tag + ' ' + w + ': the flow has power on three lines and is ' + (w < 393 ? 'scaled down' : 'at full size'),
      m && m.shown >= 3 && (w < 393 ? m.stage < 300 : m.stage === 300), m);
    await check(tag + ' ' + w + ': every dot lies on its line over a full cycle (under 1 px)', onLines(m), m);
    if (i) continue;

    // The popup gets narrower while it is open (split view, a turned phone): the dots follow the lines.
    await page.setViewportSize({ width: w - 35, height: 667 });
    await page.waitForTimeout(900);
    const m2 = await measureFlow(page);
    console.log('  ' + tag + ' ' + w + ' → ' + (w - 35) + ' ' + JSON.stringify(m2));
    await check(tag + ': narrower while open (' + (w - 35) + '): the stage shrank and every dot lies on its line', onLines(m2) && m2.stage < m.stage, m2);
    await page.setViewportSize({ width: w, height: 667 });
    await page.waitForTimeout(600);

    // Reduced motion: no dots, as before; back without it they run again.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(300);
    const calm = await measureFlow(page, 1);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(300);
    const back = await measureFlow(page, 1);
    await check(tag + ': reduced motion shows no dots, without it they are back', calm && calm.display === 'none' && calm.shown === 0 && back && back.shown >= 3, { calm, back });

    // A browser without container query units keeps the percent way: right in Chromium, the stage's size unchanged.
    if (!o.safari) {
      const cut = await dropCqw(page);
      await page.waitForTimeout(400);
      const m3 = await measureFlow(page);
      console.log('  ' + tag + ' without cqw ' + JSON.stringify(m3));
      await check(tag + ': without cqw the dots still lie on their lines and the stage keeps its size', cut > 0 && onLines(m3) && m3.stage === m.stage, { cut, m3 });
    }
  }
  await browser.close();
}
await finish();
