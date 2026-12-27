// @zustand: arbeit
// @parallel: ui   (fakes the players in the browser; the slots of the cards and the badge's entities are set in the page only; nothing is saved)
// @deckt: custom_components/casora/scripts/local/09-weich-wiedergabe.js#open custom_components/casora/scripts/local/01-basis.js#openViaCard
// A tap on a player's row opens that player's Player popup, the one its tile opens: on Home (wide screen, where the media
// badge lists the same player), in a room, in the wave menu and on the phone. On base, Home opened the Media list and the
// wave menu and the phone opened a popup without the Media library row. A Discord row still opens its game popup (Home, phone),
// and the phone's popup shows a player's volume setting in the cinema view (a cover, playing).
// How: the players are faked in the browser (fakeStates, sticky). The tile's popup (T) comes from the tile on the page, tapped
// with its own tap action (window._casoraTapTile, the bell's path). The row's popup (R) is tapped with that tile off the page.
// R must match T: title, texts, colours and the Media library row (times are left out, they move). Only the row's entity is
// checked: a row with a tile in the saved dashboard config opens with that tile's entity; a row with none opens with none.
// Checks read the player's own name and song, not the popup's text, so they hold in every language.
import { open, casoraDashboards, dashboard, stable, check, need, finish, usePage, fakeStates, cards } from './lib.mjs';

// BROWSE_MEDIA (131072) lets the popup show its Media library row (59-media-library.js needs it with PLAY, 512).
const BROWSE = 131072;

const all = await casoraDashboards();
const dash = all.find((d) => d.url === 'qa-arbeit');
const phone = all.find((d) => d.url === 'qa-arbeit-mobile');
await need('dashboards qa-arbeit and qa-arbeit-mobile', dash && phone);
const room = (dash.config.views || []).find((v) => v.path !== 'home' && JSON.stringify(v).includes('"casora_room"'));
await need('a room view with a casora_room card besides home', room);

// Made-up players and songs: nothing of the house. s1 and s2 are two speakers that play the same song (one row).
const ID = { a: 'media_player.qa_player_a', b: 'media_player.qa_player_b', c: 'media_player.qa_player_c',
  d: 'media_player.qa_player_d', e: 'media_player.qa_player_e', s1: 'media_player.qa_speaker_1', s2: 'media_player.qa_speaker_2' };
const NAME = { a: 'QA Player A', b: 'QA Player B', c: 'QA Player C', d: 'QA Player D', e: 'QA Player E', s1: 'QA Speaker 1', s2: 'QA Speaker 2' };
const SONG = { a: 'Song One', b: 'Song Two', c: 'Song Three', d: 'Song Four', e: 'Song Five', s1: 'Shared Song', s2: 'Shared Song' };
const ARTIST = { a: 'Band A', b: 'Band B', c: 'Band C', d: 'Band D', e: 'Band E', s1: 'Shared Band', s2: 'Shared Band' };
const fakes = () => ({
  ...Object.fromEntries(Object.keys(ID).map((k) => [ID[k], { state: 'playing', attributes: {
    friendly_name: NAME[k], media_title: SONG[k], media_artist: ARTIST[k], supported_features: 21437 | BROWSE } }])),
  // The volume entity of player b: b reports no volume of its own (the volume setting, on the phone, below).
  'number.qa_volume_b': { state: '37', attributes: { min: 0, max: 100, friendly_name: 'QA Volume B' } },
});

// The card with that template gets its player slots (media_player_1 …) by setConfig, in the page only.
const setSlots = (pg, template, slots, extra = {}) => pg.evaluate(([template, slots, extra]) => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes(template));
  if (!b) return false;
  const cfg = JSON.parse(JSON.stringify(b._config));
  const v = cfg.variables || (cfg.variables = {});
  for (let i = 1; i <= 10; i++) { delete v['media_player_' + i]; delete v['show_media_player_' + i]; }
  slots.forEach((id, i) => { v['media_player_' + (i + 1)] = id; v['show_media_player_' + (i + 1)] = true; });
  Object.assign(v, extra);
  b.setConfig(cfg);
  return true;
}, [template, slots, extra]);

// The media badge lists its players by entity_N; set in the page only, as the room cards are.
const setBadge = (pg, ids) => pg.evaluate((ids) => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_media_group'));
  if (!b) return false;
  const cfg = JSON.parse(JSON.stringify(b._config));
  cfg.variables = cfg.variables || {};
  ids.forEach((id, i) => { cfg.variables['entity_' + (i + 1)] = id; });
  b.setConfig(cfg);
  return true;
}, ids);

// A player's tile (casora_media, with its own tap action) put on the page, on top of the dashboard.
const tileOn = (pg, key, mobile) => pg.evaluate(([id, mobile]) => {
  if (window.__qaTile) window.__qaTile.remove();
  const el = document.createElement('button-card');
  el.setConfig({ type: 'custom:button-card', template: 'casora_media', entity: id });
  el.hass = document.querySelector('home-assistant').hass;
  el.style.cssText = 'position:fixed;z-index:2147483000;' + (mobile ? 'left:12px;top:300px;width:260px;height:120px;'
    : 'left:24px;top:140px;width:300px;height:140px;');
  document.body.appendChild(el);
  window.__qaTile = el;
  return true;
}, [ID[key], mobile]);
const tileOff = (pg) => pg.evaluate(() => { if (window.__qaTile) window.__qaTile.remove(); window.__qaTile = null; });

// A now-playing row by its slot key (mp1 = slot 1 …), at its left part, away from the buttons.
const rowAt = (key) => {
  const r = window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0 && x.getAttribute('data-k') === key);
  if (!r) return null;
  r.scrollIntoView({ block: 'center' });
  const b = r.getBoundingClientRect();
  return { x: b.x + b.width * 0.3, y: b.y + b.height / 2 };
};
const rowOf = (pg, key) => stable(pg, rowAt, key, { max: 8000, until: (v) => v != null });
const rowsShown = (pg) => pg.evaluate(() => !!window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0));
const waveAt = () => {
  const w = window.__pierce('.np-head-wave').find((x) => x.getBoundingClientRect().width > 0);
  if (!w) return null;
  const r = w.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const tapAt = (pg, mobile, p) => (mobile ? pg.touchscreen.tap(p.x, p.y) : pg.mouse.click(p.x, p.y));
// The wave menu shows its rows only while it is open; a closed popup may have shut it again.
const openWave = async (pg, mobile) => {
  if (!(await rowsShown(pg))) await tapAt(pg, mobile, await stable(pg, waveAt, null, { max: 6000, until: (v) => v != null }));
};
const badgeAt = async (pg) => {
  await pg.evaluate(() => { const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_media_group')); if (b) b.scrollIntoView({ block: 'center', inline: 'center' }); });
  const c = (await cards(pg, 'casora_badge_media_group')).find((x) => x.w > 20);
  return c ? { x: c.x + c.w / 2, y: c.y + c.h / 2 } : null;
};

// The open popup: header title, the entity it opened from, the visible texts without times, the Media library row (its
// structural marker, data-casora-library), and the colours of its visible elements (computed styles; the ring and the
// accent are among them).
const popup = () => {
  const pop = window.__pierce('casora-popup')[0];
  if (!pop || !pop.hasAttribute('open')) return null;
  const root = pop.shadowRoot || pop;
  const leaves = [];
  const colours = new Set();
  window.__pierce('*', root).forEach((n) => {
    if (n.getBoundingClientRect().height <= 0) return;
    const cs = getComputedStyle(n);
    colours.add([cs.color, cs.backgroundColor, cs.borderTopColor, cs.boxShadow].join('|'));
    if (!n.children.length && n.textContent.trim()) {
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (!/^\d{1,2}:\d{2}$/.test(t)) leaves.push(t);
    }
  });
  const t = root.querySelector('.header-title');
  return { title: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', entity: pop._casoraEntity || null, leaves,
    lib: window.__pierce('[data-casora-library]', root).length, colours: [...colours].sort() };
};
const dialogOpen = () => window.__pierce('ha-more-info-dialog').length > 0;

// Waits until a popup is open and has stopped changing; the HA dialog instead of a popup is seen too.
const readPopup = async (pg) => ({
  p: await stable(pg, popup, null, { max: 9000, quiet: 1200 }),
  dlg: await pg.evaluate(dialogOpen).catch(() => false),
});
// Closes the popup and waits until none is open (the element stays in the page, so the attribute is what counts).
const closePopup = async (pg) => {
  await pg.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  await pg.waitForFunction(() => !window.__pierce('casora-popup').some((x) => x.hasAttribute('open')), null, { timeout: 4000 }).catch(() => {});
};
// The tile's popup: the tile on the page, tapped with its own tap action (the bell's path, window._casoraTapTile).
// A real pointer tap on a tile put on the page opens nothing (its hass-action fires, the popup does not), so the test
// does not use one for it.
const tileTap = async (pg, mobile, key) => {
  await tileOn(pg, key, mobile);
  const tapped = await pg.evaluate((id) => new Promise((res) => {
    if (!window._casoraTapTile) return res('no tap');
    window._casoraTapTile(id, (ok) => res(ok));
  }), ID[key]);
  return { ...(await readPopup(pg)), tapped };
};
// The row's popup: a real tap on the row (mouse or finger).
const rowTap = async (pg, mobile, key) => {
  const p = await rowOf(pg, key);
  if (!p) return { p: null, dlg: false, missing: true };
  await tapAt(pg, mobile, p);
  return readPopup(pg);
};

// A Player popup of one player: its own name and its own song, and no other player's name. Language-free.
const playerPopup = (r, k, others = []) => !!r.p && !r.dlg && r.p.title === NAME[k] && r.p.leaves.includes(SONG[k])
  && others.every((o) => !r.p.leaves.some((t) => t.includes(NAME[o])));
// The row's popup matches the tile's: title, texts, colours, and the Media library row in both.
const sameAsTile = (t, r) => !!t.p && !!r.p && !t.dlg && !r.dlg && r.p.title === t.p.title
  && JSON.stringify(r.p.leaves) === JSON.stringify(t.p.leaves) && JSON.stringify(r.p.colours) === JSON.stringify(t.p.colours)
  && t.p.lib > 0 && r.p.lib > 0;

// Desktop: Home (rows, media badge, paused ring, wave), then a room view (a tile, no tile, two speakers, hidden), then the Discord row on Home.
const dk = await open({ width: 1440, height: 1000, theme: 'Casora', dark: false, lang: process.env.CASORA_QA_LANG });
usePage(dk.page);
await dashboard(dk.page, dash.url + '/home', 3);
await fakeStates(dk.page, fakes(), { sticky: true });
await need('Home: the room card takes players a and b (rows, no wave)', await setSlots(dk.page, 'casora_room', [ID.a, ID.b],
  { show_now_playing: false, show_media: true }));
// The rows on Home stand in the media sub-row, folded away on a fresh Home Assistant: open it, in the page only.
await fakeStates(dk.page, { 'input_select.casora_expanded_row': { state: 'media' } }, { sticky: true });
await need('Home: the media badge takes players a to d (its own entities)', await setBadge(dk.page, [ID.a, ID.b, ID.c, ID.d]));
await dk.page.waitForFunction(() => window.__pierce('.r').some((x) => x.getBoundingClientRect().height > 0), null, { timeout: 8000 }).catch(() => {});

{
  const t = await tileTap(dk.page, false, 'a');
  await check('Home: the tile of player a opens its Player popup (its name and song)', playerPopup(t, 'a', ['b']), t);
  await closePopup(dk.page);
  await tileOff(dk.page);
  const r = await rowTap(dk.page, false, 'mp1');
  await check('Home: the row of player a, with no tile on the page, opens the same popup as its tile (title, texts, colours, Media library row)',
    playerPopup(r, 'a', ['b']) && r.p.entity === null && sameAsTile(t, r), { tile: t, row: r });
  await closePopup(dk.page);
}
{
  const p = await badgeAt(dk.page);
  await need('Home: the media badge is on the page', p);
  await dk.page.mouse.click(p.x, p.y);
  const r = await readPopup(dk.page);
  await check('Media badge: still opens the Media list, with both of its players (their songs), not one player\'s popup',
    !r.dlg && !!r.p && [SONG.a, SONG.b].every((x) => r.p.leaves.some((t) => t.includes(x))), r);
  await closePopup(dk.page);
}
// Ring after a pause (more than 2 s): the row's popup and the tile's popup have the same colours in the same state.
// The patch carries the fake's attributes: a state-only patch loses them on the next state update HA sends (sticky record).
await fakeStates(dk.page, { [ID.a]: { state: 'paused', attributes: fakes()[ID.a].attributes } }, { sticky: true });
await dk.page.waitForTimeout(2500);
{
  const t = await tileTap(dk.page, false, 'a');
  await closePopup(dk.page);
  await tileOff(dk.page);
  const r = await rowTap(dk.page, false, 'mp1');
  await check('Home, paused: the row\'s popup has the tile\'s colours (ring) after more than 2 s', sameAsTile(t, r) && playerPopup(r, 'a', ['b']),
    { tileColours: t.p && t.p.colours, rowColours: r.p && r.p.colours, tileTitle: t.p && t.p.title, rowTitle: r.p && r.p.title });
  await closePopup(dk.page);
}
await fakeStates(dk.page, { [ID.a]: { state: 'playing', attributes: fakes()[ID.a].attributes } }, { sticky: true });

// Wave menu (Home, now-playing on): the row of player a, with no tile on the page, opens the tile's popup.
await dashboard(dk.page, dash.url + '/home', 3);
await fakeStates(dk.page, fakes(), { sticky: true });
await need('Wave: the Home room card takes players a and b with now-playing on', await setSlots(dk.page, 'casora_room', [ID.a, ID.b],
  { show_now_playing: true, show_media: true }));
{
  const t = await tileTap(dk.page, false, 'a');
  await closePopup(dk.page);
  await tileOff(dk.page);
  await openWave(dk.page, false);
  const r = await rowTap(dk.page, false, 'mp1');
  await check('Wave menu: the row of player a opens the same popup as its tile (title, texts, colours, Media library row)',
    playerPopup(r, 'a', ['b']) && r.p.entity === null && sameAsTile(t, r), { tile: t, row: r });
  await closePopup(dk.page);
}

// Room view (now-playing on). The saved dashboard config is read once; the page's copy gets two cards for the row path:
// player c's tile (visible), and a card for player e that only another user sees (hidden for this user).
await dashboard(dk.page, dash.url + '/' + room.path, 1);
await fakeStates(dk.page, fakes(), { sticky: true });
await need('Room: the room card takes players c, d and the two speakers', await setSlots(dk.page, 'casora_room',
  [ID.c, ID.d, ID.s1, ID.s2], { show_now_playing: true, show_media: true }));
await need('Room: the config reader can be wrapped in the page', await dk.page.evaluate(([c, e, view]) => {
  if (!window._casoraCfgOnce) return false;
  const orig = window._casoraCfgOnce;
  window.__qaOrigCfg = orig;
  const extra = [{ type: 'custom:button-card', template: 'casora_media', entity: c },
    { type: 'custom:button-card', template: 'casora_media', entity: e, visibility: [{ condition: 'user', users: ['qa-someone-else'] }] }];
  const w = function (h, url) {
    return orig(h, url).then((cfg) => {
      const x = JSON.parse(JSON.stringify(cfg));
      const v = (x.views || []).find((q) => q.path === view);
      if (v) (v.cards || (v.cards = [])).push(...extra);
      return x;
    });
  };
  w.forget = orig.forget;
  window._casoraCfgOnce = w;
  return true;
}, [ID.c, ID.e, room.path]));
{
  await openWave(dk.page, false);
  const t = await tileTap(dk.page, false, 'c');
  await closePopup(dk.page);
  await openWave(dk.page, false);
  const r = await rowTap(dk.page, false, 'mp1');
  await check('Room with a tile: the row of player c opens its popup with the tile\'s entity, the same as the tile',
    playerPopup(r, 'c', ['d', 's1', 's2']) && r.p.entity === ID.c && sameAsTile(t, r), { tile: t, row: r });
  await closePopup(dk.page);
  await tileOff(dk.page);
}
{
  await openWave(dk.page, false);
  const t = await tileTap(dk.page, false, 'd');
  await closePopup(dk.page);
  await tileOff(dk.page);
  await openWave(dk.page, false);
  const r = await rowTap(dk.page, false, 'mp2');
  await check('Room without a tile: the row of player d opens its own popup, the same as its tile (no entity, as no tile is in the config)',
    playerPopup(r, 'd', ['c', 's1', 's2']) && r.p.entity === null && sameAsTile(t, r), { tile: t, row: r });
  await closePopup(dk.page);
}
{
  await openWave(dk.page, false);
  const r = await rowTap(dk.page, false, 'mp3');
  await check('Two speakers in one row: a tap opens the first speaker\'s popup', !r.dlg && !!r.p && r.p.title === NAME.s1, r);
  await closePopup(dk.page);
}
// A player whose every card is hidden for the signed-in user opens nothing: no popup and no HA dialog.
const opened = await dk.page.evaluate((e) => new Promise((res) => {
  window._casoraNotifyOpenViaCard(e, (ok) => res(ok), null, true, false, true);
  setTimeout(() => res('no answer'), 5000);
}), ID.e);
await dk.page.waitForTimeout(1500);
{
  const p = await dk.page.evaluate(() => !!window.__pierce('casora-popup').find((x) => x.hasAttribute('open')));
  const dlg = await dk.page.evaluate(dialogOpen);
  await check('Hidden player: every card of it is hidden for this user, so it opens nothing (no popup, no HA dialog)',
    opened === true && !p && !dlg, { done: opened, popup: p, dialog: dlg });
}
// A Discord activity row (its game) opens the same popup as on base: title, entity and no HA dialog. Expected values from base.
const DC = { discord_online: 'binary_sensor.qa_discord_online', discord_game: 'sensor.qa_discord_game', discord_label: 'QA PC' };
const discordFake = { 'binary_sensor.qa_discord_online': { state: 'on' }, 'sensor.qa_discord_game': { state: 'QA Game', attributes: { friendly_name: 'QA Discord Game' } } };
await dashboard(dk.page, dash.url + '/home', 3);
await fakeStates(dk.page, discordFake, { sticky: true });
await need('Home: the room card takes the Discord variables', await setSlots(dk.page, 'casora_room', [], { show_now_playing: true, show_media: true, ...DC }));
await openWave(dk.page, false);
{
  const r = await rowTap(dk.page, false, 'discord');
  await check('Home: the Discord row opens the game popup as on base (title, entity, no HA dialog)', !r.dlg && !!r.p
    && r.p.title === 'QA Discord Game' && r.p.entity === 'sensor.qa_discord_game', r);
  await closePopup(dk.page);
}
await dk.page.evaluate(() => { if (window.__qaOrigCfg) window._casoraCfgOnce = window.__qaOrigCfg; });
await dk.browser.close();

// Phone (now-playing list, touch): the row of player a, with no tile on the page, opens the tile's popup.
const ph = await open({ width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true, theme: 'Casora', lang: process.env.CASORA_QA_LANG });
usePage(ph.page);
await dashboard(ph.page, phone.url + '/home', 2);
await fakeStates(ph.page, fakes(), { sticky: true });
await need('Phone: the now-playing card takes players a and b', await setSlots(ph.page, 'casora_mobile_now_playing', [ID.a, ID.b]));
{
  const t = await tileTap(ph.page, true, 'a');
  await closePopup(ph.page);
  await tileOff(ph.page);
  const r = await rowTap(ph.page, true, 'mp1');
  await check('Phone: a tap on the row of player a opens the same popup as its tile (title, texts, colours, Media library row)',
    playerPopup(r, 'a', ['b']) && r.p.entity === null && sameAsTile(t, r), { tile: t, row: r });
  await closePopup(ph.page);
}
// The volume setting (Studio, media: volume entity of the player) in the cinema view: player b plays with a cover, so the
// popup takes the cinema layout, which draws the volume row (the v3 wheel reads only the player's own volume_level, which b
// lacks). Its volume entity reads 37 of 100: the row's popup shows 37, and without the setting it shows no volume at all.
const COVER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const setVolumeSetting = (pg, on) => pg.evaluate(([id, on]) => {
  window.CASORA_SETTINGS = window.CASORA_SETTINGS || {};
  window.CASORA_SETTINGS.media = window.CASORA_SETTINGS.media || {};
  const players = window.CASORA_SETTINGS.media.players = window.CASORA_SETTINGS.media.players || {};
  if (on) players[id] = { volume_entity: 'number.qa_volume_b' }; else delete players[id];
}, [ID.b, on]);
const shows37 = (r) => !!r.p && r.p.leaves.some((t) => /^37\s?%?$/.test(t));
// A sticky patch replaces the entity's whole entry, so b's fake is sent in full (name, song, features) with the cover changed.
const bWith = (cover) => ({ [ID.b]: { state: 'playing', attributes: { ...fakes()[ID.b].attributes, entity_picture: cover } } });
await fakeStates(ph.page, bWith(COVER), { sticky: true });
await setVolumeSetting(ph.page, true);
{
  const r = await rowTap(ph.page, true, 'mp2');
  await check('Phone, cinema view: the row of player b shows the volume setting (37)', playerPopup(r, 'b', ['a']) && shows37(r), r);
  await closePopup(ph.page);
}
await setVolumeSetting(ph.page, false);
{
  const r = await rowTap(ph.page, true, 'mp2');
  await check('Phone, cinema view, no setting: the row of player b shows no volume', playerPopup(r, 'b', ['a']) && !shows37(r), r);
  await closePopup(ph.page);
}
await fakeStates(ph.page, bWith(null), { sticky: true });
// The Discord row on the phone: the same title and entity as on Home (its casora_game popup, built for the tap).
await fakeStates(ph.page, discordFake, { sticky: true });
await need('Phone: the now-playing card takes the Discord variables', await setSlots(ph.page, 'casora_mobile_now_playing', [], DC));
{
  const r = await rowTap(ph.page, true, 'discord');
  await check('Phone: the Discord row opens the game popup with its entity, as on Home (title, entity, no HA dialog)', !r.dlg && !!r.p
    && r.p.title === 'QA Discord Game' && r.p.entity === 'sensor.qa_discord_game', r);
  await closePopup(ph.page);
}

await finish();
