// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/59-media-library.js custom_components/casora/scripts/local/47-media-extra.js#sec,has
// 22.12.2026: music could only be continued in the media popup, never chosen. Expected: a player that can be browsed has
// the row „Mediathek“; it leads through Home Assistant's media tree, plays with one tap, puts tracks into the queue,
// says so when a folder is empty or does not answer, and leads back to the popup. Players without a library: no row.
import { open, usePage, dashboard, casoraDashboard, check, need, finish, shot } from './lib.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const BAD = 'media_player.testlautsprecher_bad', KUE = 'media_player.testlautsprecher_kueche';
for (const o of [{ width: 1280, height: 900, dark: false, theme: 'Casora' }, { width: 390, height: 844, dark: true, theme: 'Casora', touch: true, isMobile: true }]) {
  const wo = o.width + 'px: ';
  const { page } = await open(o);
  usePage(page);
  await dashboard(page, dash.url + '/' + (dash.config.views[0].path || '0'), 3);
  await need(wo + 'test speaker with a library', await page.evaluate((id) => !!((document.querySelector('home-assistant').hass.states[id] || { attributes: {} }).attributes.supported_features & 131072), BAD));
  const state = () => page.evaluate((id) => { const s = document.querySelector('home-assistant').hass.states[id]; return { s: s.state, id: s.attributes.media_content_id, q: s.attributes.queue_added }; }, BAD);
  const popup = async (id) => {
    await page.evaluate(() => { try { window.casoraPopup && window.casoraPopup.close(); } catch (e) { /* closed */ } });
    await page.waitForTimeout(800);
    await page.evaluate((x) => window._casoraNotifyOpenViaCard(x, () => {}, null, true), id);
    await page.waitForTimeout(3000);
  };
  const row = () => page.evaluate(() => { const s = window.casoraPopup.surface; const r = window.__pierce('[data-casora-library]', s).find((x) => x.getBoundingClientRect().width > 0); return r ? r.textContent.trim() : null; });
  const lib = () => page.locator('casora-media-library');
  const tap = async (loc) => { await loc.scrollIntoViewIfNeeded(); await (o.touch ? loc.tap() : loc.click()); };

  const back = async () => { await tap(page.locator('.header-back:visible').first()); await page.waitForTimeout(500); };
  await popup(KUE);
  await check(wo + 'player without a library: no row', (await row()) === null);
  await popup(BAD);
  await check(wo + 'player with a library: row „Mediathek“', /Mediathek|Media library/.test((await row()) || ''), await row());
  await tap(page.locator('[data-casora-library]').first());
  await lib().locator('.row').first().waitFor({ timeout: 15000 });
  await check(wo + 'start page lists the folders', (await lib().locator('.row').count()) === 4);
  await tap(lib().locator('.go', { hasText: 'Alben' }));
  await lib().locator('.cv').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  await shot('library ' + o.width);
  // Seen, not only there: the title is painted (hiding it changes the pixels of its box).
  const name = lib().locator('.cv .nm').first();
  const box = await name.boundingBox();
  const px = async () => (await page.screenshot({ clip: box, animations: 'disabled' })).toString('base64');
  const with_ = await px(); await name.evaluate((n) => { n.style.color = 'transparent'; });
  const without = await px(); await name.evaluate((n) => { n.style.color = ''; });
  await check(wo + 'the titles can be seen', with_ !== without);
  await check(wo + 'albums as covers with pictures', (await lib().locator('.cv').count()) === 12 && (await lib().locator('.cv img').count()) === 12);
  await lib().locator('.find').fill('strassen');
  await check(wo + 'the search finds „Leise Straßen“', (await lib().locator('.cv').count()) === 1);
  await tap(lib().locator('.cv').first());
  await lib().locator('.num').first().waitFor({ timeout: 15000 });
  await check(wo + 'tracks as a numbered list', (await lib().locator('.row').count()) === 12 && (await lib().locator('.num').first().textContent()) === '1');
  const fits = await page.evaluate(() => { const l = window.__pierce('casora-media-library', window.casoraPopup.surface)[0], b = l.getBoundingClientRect(); return [...l.shadowRoot.querySelectorAll('button')].every((x) => { const r = x.getBoundingClientRect(); return r.right <= b.right + 1 && r.height >= 44; }); });
  await check(wo + 'every button is at least 44 high and inside the page', fits);
  await tap(lib().locator('.go').nth(2));
  await page.waitForTimeout(1500);
  await check(wo + 'a tap plays the track', (await state()).id === 'track/9/3' && (await state()).s === 'playing', await state());
  await check(wo + 'the playing track is marked', (await lib().locator('.row.on').count()) === 1);
  await tap(lib().locator('.act').nth(4));
  await page.waitForTimeout(1200);
  await check(wo + '„Zur Warteschlange“ adds and keeps playing', (await state()).q === 'track/9/5' && (await state()).id === 'track/9/3', await state());
  await shot('tracks ' + o.width);
  await page.goBack(); await page.waitForTimeout(700);
  await check(wo + 'back from the tracks: the filter of the album list is still there', (await lib().locator('.find').inputValue()) === 'strassen' && (await lib().locator('.cv').count()) === 1);
  await page.goBack(); await page.waitForTimeout(700);
  await check(wo + 'the browser’s back leads up level by level', (await lib().locator('.row').count()) === 4);
  await tap(lib().locator('.go', { hasText: 'Neu hinzugefügt' }));
  await lib().locator('.msg').waitFor({ timeout: 15000 });
  await check(wo + 'an empty folder says so', /nichts zum Abspielen|nothing to play/.test(await lib().locator('.msg').textContent()));
  await back();
  await tap(lib().locator('.go', { hasText: 'Freigaben' }));
  await lib().locator('.msg button').waitFor({ timeout: 15000 });
  await check(wo + 'a folder that fails offers another try', true);
  await back();
  await check(wo + 'back from the failure: the start page', (await lib().locator('.row').count()) === 4);
  await back();
  await page.waitForTimeout(2000);
  await check(wo + '‹ on the start page: the media popup again', !!(await row()));
  await page.evaluate((id) => document.querySelector('home-assistant').hass.callService('media_player', 'media_stop', {}, { entity_id: id }), BAD);
}
await finish();
