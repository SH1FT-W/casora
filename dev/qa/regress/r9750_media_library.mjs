// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/59-media-library.js custom_components/casora/scripts/local/47-media-extra.js#sec,has custom_components/casora/scripts/casora-core.js#mediaMode
// 22.12.2026: music could only be continued in the media popup, never chosen. Expected: a player that can be browsed has
// the row „Mediathek“; it leads through Home Assistant's media tree, plays with one tap, puts tracks into the queue,
// says so when a folder is empty or does not answer, and leads back to the popup. Players without a library: no row.
// The same speaker has shuffle and repeat: both keys switch and follow the player's state; a player without has none.
import { open, usePage, dashboard, casoraDashboard, check, need, finish, shot } from './lib.mjs';

const dash = await casoraDashboard();
await need('a Casora dashboard', dash);
const BAD = 'media_player.testlautsprecher_bad', KUE = 'media_player.testlautsprecher_kueche', BUERO = 'media_player.testlautsprecher_buero';
// A wait that times out must not end the run: the check() after it reports the miss by its name and value.
const quiet = (p) => p.catch(() => { /* timed out: the following check() fails */ });
// Real finger taps on both sizes (hasTouch): the wide screen taps like the phone.
for (const o of [{ width: 1280, height: 900, dark: false, theme: 'Casora', touch: true }, { width: 390, height: 844, dark: true, theme: 'Casora', touch: true, isMobile: true }]) {
  const wo = o.width + 'px: ';
  const { page } = await open(o);
  usePage(page);
  await dashboard(page, dash.url + '/' + (dash.config.views[0].path || '0'), 3);
  await need(wo + 'test speaker with a library', await page.evaluate((id) => !!((document.querySelector('home-assistant').hass.states[id] || { attributes: {} }).attributes.supported_features & 131072), BAD));
  // With an icon the next step taps the key again: also wait until the popup takes that tap (casora-core.js ignores a
  // second control tap within 400 ms of the last one, _casoraUILastTap).
  const waitForPlayer = (expected, icon) => quiet(page.waitForFunction(([id, expected, icon]) => {
    const player = document.querySelector('home-assistant')?.hass?.states?.[id];
    if (!player || player.state !== expected) return false;
    if (!icon) return true;
    if (Date.now() - (window._casoraUILastTap || 0) < 400) return false;
    const library = window.__pierce('casora-media-library', window.casoraPopup.surface)[0];
    return library?.shadowRoot?.querySelector('.np-k.lg ha-icon')?.getAttribute('icon') === icon;
  }, [BAD, expected, icon], { timeout: 5000 }));
  // A player that still plays from an earlier run would show its bar before the first tap: stop it first.
  await page.evaluate((id) => document.querySelector('home-assistant').hass.callService('media_player', 'media_stop', {}, { entity_id: id }), BAD);
  await waitForPlayer('idle');
  const state = () => page.evaluate((id) => { const s = document.querySelector('home-assistant').hass.states[id]; return { s: s.state, id: s.attributes.media_content_id, q: s.attributes.queue_added, pos: s.attributes.media_position }; }, BAD);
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
  const keys = page.locator('.hm-b.mode:visible');
  const modes = () => page.evaluate((id) => { const a = document.querySelector('home-assistant').hass.states[id].attributes; return [a.shuffle, a.repeat]; }, BAD);
  const call = (service, data) => page.evaluate(([s, d, id]) => document.querySelector('home-assistant').hass.callService('media_player', s, d, { entity_id: id }), [service, data, BAD]);
  await call('shuffle_set', { shuffle: false });
  await call('repeat_set', { repeat: 'off' });
  await popup(KUE);
  await check(wo + 'player without a library: no row', (await row()) === null);
  await check(wo + 'player without shuffle and repeat: no keys', (await keys.count()) === 0);
  await popup(BAD);
  const sizes = await keys.evaluateAll((all) => all.map((k) => { const r = k.getBoundingClientRect(), p = k.parentNode.getBoundingClientRect(); return [r.width, r.height, r.left >= p.left - 1 && r.right <= p.right + 1]; }));
  await check(wo + 'shuffle and repeat keys, at least 44 px, inside the row', sizes.length === 2 && sizes.every(([w, h, inside]) => w >= 44 && h >= 44 && inside), sizes);
  const signs = await keys.locator('ha-icon').evaluateAll((all) => all.map((i) => i.getBoundingClientRect().width));
  await check(wo + 'their signs at 22 px', signs.length === 2 && signs.every((w) => Math.round(w) === 22), signs);
  const press = async (i) => { await tap(keys.nth(i)); await page.waitForTimeout(1200); return modes(); };
  await check(wo + 'a tap switches shuffle on', (await press(0))[0] === true);
  for (const next of ['all', 'one', 'off']) await check(wo + 'repeat goes to ' + next, (await press(1))[1] === next);
  await call('shuffle_set', { shuffle: false });
  await call('repeat_set', { repeat: 'one' });
  await page.waitForTimeout(1500);
  await check(wo + 'a change from outside shows in the open popup', (await keys.nth(0).getAttribute('aria-pressed')) === 'false'
    && (await keys.nth(1).locator('ha-icon').getAttribute('icon')) === 'mdi:repeat-once');
  await call('repeat_set', { repeat: 'off' });
  await shot('shuffle repeat ' + o.width);
  await check(wo + 'player with a library: row „Mediathek“', /Mediathek|Media library|Mediatheek/.test((await row()) || ''), await row());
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
  await check(wo + 'no bar before the first tap', (await lib().locator('.np-row').count()) === 0);
  await tap(lib().locator('.go').nth(2));
  await page.waitForTimeout(1500);
  await check(wo + 'a tap plays the track', (await state()).id === 'track/9/3' && (await state()).s === 'playing', await state());
  await check(wo + 'the playing track is marked', (await lib().locator('.row.on').count()) === 1);
  // The bar under the page: the song with its line, pause, the volume on wide screens only, a seek; its title leads to the
  // Player popup and back to this list.
  await check(wo + 'the bar shows the playing song', (await lib().locator('.np-row').count()) === 1 && /Test track\/9\/3/.test(await lib().locator('.np-t').textContent()));
  await check(wo + 'the bar has the song length line with a knob', (await lib().locator('.hm-seek[data-np-seek] .hm-knob').count()) === 1);
  await check(wo + 'the bar has the volume only on wide screens', (await lib().locator('.np-vol').count()) === (o.width > 760 ? 1 : 0));
  // The times sit left and right of the line, on one row; the length is the song's.
  const rowY = async (sel) => { const b = await lib().locator(sel).boundingBox(); return b.y + b.height / 2; };
  await check(wo + 'the times are on the line’s row', Math.abs((await rowY('.hm-pos')) - (await rowY('.hm-seek'))) < 6 && Math.abs((await rowY('.hm-len')) - (await rowY('.hm-seek'))) < 6);
  await check(wo + 'the length reads the song’s length', (await lib().locator('.hm-len').textContent()) === '3:34');
  // A key on the bar: Tab marks the controls (58-keyboard.js: prepare), then Enter taps the focused one.
  await page.evaluate(() => window._casoraKeyboard.prepare());
  await lib().locator('.np-k.lg').focus();
  await page.keyboard.press('Enter');
  await waitForPlayer('paused', 'mdi:play');
  await check(wo + 'Enter on the focused pause key pauses', (await state()).s === 'paused', await state());
  await check(wo + 'the key turns to play', (await lib().locator('.np-k.lg ha-icon').getAttribute('icon')) === 'mdi:play');
  await lib().locator('.np-k.lg').focus();   // the key is a play key now: focus it again
  await page.keyboard.press('Enter');
  await waitForPlayer('playing', 'mdi:pause');
  await check(wo + 'Enter on the focused play key plays again', (await state()).s === 'playing', await state());
  const barKeysTall = await page.evaluate(() => [...window.__pierce('casora-media-library', window.casoraPopup.surface)[0].shadowRoot.querySelectorAll('.np-k')].every((x) => x.getBoundingClientRect().height >= 44));
  await check(wo + 'the bar’s keys are at least 44 high', barKeysTall);
  await tap(lib().locator('.np-k.lg'));
  await waitForPlayer('paused', 'mdi:play');
  await check(wo + 'the bar pauses', (await state()).s === 'paused', await state());
  await check(wo + 'the tapped key turns to play', (await lib().locator('.np-k.lg ha-icon').getAttribute('icon')) === 'mdi:play');
  await tap(lib().locator('.np-k.lg'));
  await waitForPlayer('playing', 'mdi:pause');
  await check(wo + 'the bar plays again', (await state()).s === 'playing', await state());
  // While it plays, the time played counts on.
  const t1 = await lib().locator('.hm-pos').textContent();
  await quiet(lib().locator('.hm-pos').filter({ hasNotText: t1 }).waitFor({ timeout: 3000 }));
  const t2 = await lib().locator('.hm-pos').textContent();
  await check(wo + 'the time played counts on while it plays', t1 !== t2, [t1, t2]);
  const sb = await lib().locator('.hm-seek').boundingBox();
  if (o.touch) await lib().locator('.hm-seek').tap({ position: { x: sb.width * 0.5, y: sb.height / 2 } });
  else await lib().locator('.hm-seek').click({ position: { x: sb.width * 0.5, y: sb.height / 2 } });
  await quiet(page.waitForFunction((id) => {
    const position = document.querySelector('home-assistant')?.hass?.states?.[id]?.attributes.media_position;
    return Math.abs(position - 107) < 8;
  }, BAD, { timeout: 5000 }));
  const at = (await state()).pos;
  await check(wo + 'a tap on the line jumps to its place', Math.abs(at - 107) < 8, at);
  await tap(lib().locator('.np-me'));
  await quiet(lib().waitFor({ state: 'detached', timeout: 5000 }));
  await check(wo + 'the title opens the Player popup', (await lib().count()) === 0);
  await back();
  await lib().locator('.num').first().waitFor({ timeout: 15000 });
  await check(wo + 'back from the Player popup: the same list', (await lib().locator('.num').count()) === 12);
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
  await check(wo + 'an empty folder says so', /nichts zum Abspielen|nothing to play|niets om af te spelen/.test(await lib().locator('.msg').textContent()));
  await back();
  await tap(lib().locator('.go', { hasText: 'Freigaben' }));
  await lib().locator('.msg button').waitFor({ timeout: 15000 });
  await check(wo + 'a folder that fails offers another try', true);
  await back();
  await check(wo + 'back from the failure: the start page', (await lib().locator('.row').count()) === 4);
  await back();
  await page.waitForTimeout(2000);
  await check(wo + '‹ on the start page: the media popup again', !!(await row()));
  // A station (radio) has no song length: the bar shows the song and its keys, but no line.
  await tap(page.locator('[data-casora-library]').first());
  await lib().locator('.row').first().waitFor({ timeout: 15000 });
  await tap(lib().locator('.go', { hasText: 'Radio' }));
  await lib().locator('.go', { hasText: 'Testradio Eins' }).first().waitFor({ timeout: 15000 });
  await tap(lib().locator('.go', { hasText: 'Testradio Eins' }).first());
  await quiet(page.waitForFunction((id) => {
    const player = document.querySelector('home-assistant')?.hass?.states?.[id];
    const library = window.__pierce('casora-media-library', window.casoraPopup.surface)[0]?.shadowRoot;
    return player?.state === 'playing' && player.attributes.media_content_id === 'radio/0'
      && library?.querySelector('.np-row') && !library.querySelector('.hm-prog');
  }, BAD, { timeout: 5000 }));
  // A negative check needs a fixed wait: the position line may only come after the bar shows.
  await page.waitForTimeout(1500);
  await check(wo + 'a station plays', (await state()).s === 'playing' && (await state()).id === 'radio/0', await state());
  await check(wo + 'a station shows the bar without a song line', (await lib().locator('.np-row').count()) === 1 && (await lib().locator('.hm-prog').count()) === 0);
  await page.evaluate((id) => document.querySelector('home-assistant').hass.callService('media_player', 'media_stop', {}, { entity_id: id }), BAD);
  // Whole-service search (the office speaker, not the bathroom one: its search field is a list filter in the steps above).
  // One word under each result of a search with all five types; radio and audiobook get none; the words come back after going back.
  await popup(BUERO);
  await check(wo + 'office speaker: row „Mediathek“', /Mediathek|Media library|Mediatheek/.test((await row()) || ''), await row());
  await tap(page.locator('[data-casora-library]').first());
  await lib().locator('.find').waitFor({ timeout: 15000 });
  await lib().locator('.find').fill('ruhig');
  await lib().locator('.row').nth(6).waitFor({ timeout: 15000 });
  await check(wo + 'search results: one list of seven, no pictures', (await lib().locator('.row').count()) === 7 && (await lib().locator('.cv').count()) === 0);
  const words = await lib().locator('.row .ty').allTextContents();
  await check(wo + 'a word under song, album, artist, playlist and podcast; none under radio and audiobook',
    words.length === 5 && /^Album$/.test(words[0]) && /^(Song|Nummer)$/.test(words[1]) && /^(Künstler|Artist|Artiest)$/.test(words[2])
    && /^(Playlist|Afspeellijst)$/.test(words[3]) && /^Podcast$/.test(words[4])
    && (await lib().locator('.row').nth(5).locator('.ty').count()) === 0 && (await lib().locator('.row').nth(6).locator('.ty').count()) === 0, words);
  await tap(lib().locator('.go').first());  // the album „Testensemble - Ruhige Räume“
  await lib().locator('.num').first().waitFor({ timeout: 15000 });
  await page.goBack(); await page.waitForTimeout(700);
  await check(wo + 'back from the album: the search and its words are still there',
    (await lib().locator('.find').inputValue()) === 'ruhig' && (await lib().locator('.row').count()) === 7 && (await lib().locator('.ty').count()) === 5);
}
await finish();
