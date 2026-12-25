// @zustand: arbeit
// @parallel: ui   (fakes the players in the browser and sets the room cards' player slots in the page; nothing is saved)
// @deckt: custom_components/casora/scripts/local/09-weich-wiedergabe.js#open custom_components/casora/scripts/local/01-basis.js#openViaCard
// A tap on an active player did not always open that player's Player popup. On Home (wide screen) it opened the Media
// list; on the phone and in the wave menu it opened a Player popup without the Media library row and without the
// "Playing" line; a player without a tile in a room opened the Media list too. Expected: the Player popup of the tapped
// player, as from its tile, in a room, on Home, in the wave menu and on the phone. Two speakers with the same song are one
// row: a tap opens the first speaker. The media badge still opens the Media list.
// Nothing is saved. The players are faked in the browser (fakeStates); the room cards get their player slots in the page
// only (setConfig). The room's tile for one player is added to the page's dashboard config and rendered in the page, for
// its own tap; both go when the page closes. The checks read the player's own name and song, not the popup's text, so
// they hold in every language.
import { open, casoraDashboards, dashboard, stable, check, need, finish, usePage, fakeStates } from './lib.mjs';

const all = await casoraDashboards();
const dash = all.find((d) => d.url === 'qa-arbeit');
const phone = all.find((d) => d.url === 'qa-arbeit-mobile');
await need('dashboards qa-arbeit and qa-arbeit-mobile', dash && phone);
const room = (dash.config.views || []).find((v) => v.path !== 'home' && JSON.stringify(v).includes('"casora_room"'));
await need('a room view with a casora_room card besides home', room);

// Made-up players: the names and songs are the test's own, nothing of the house.
const ID = { a: 'media_player.qa_player_a', b: 'media_player.qa_player_b', c: 'media_player.qa_player_c',
  d: 'media_player.qa_player_d', s1: 'media_player.qa_speaker_1', s2: 'media_player.qa_speaker_2' };
const NAME = { a: 'QA Player A', b: 'QA Player B', c: 'QA Player C', d: 'QA Player D', s1: 'QA Speaker 1', s2: 'QA Speaker 2' };
const SONG = { a: 'Song One', b: 'Song Two', c: 'Song Three', d: 'Song Four', s1: 'Shared Song', s2: 'Shared Song' };
const ARTIST = { a: 'Band A', b: 'Band B', c: 'Band C', d: 'Band D', s1: 'Shared Band', s2: 'Shared Band' };
const fakes = () => Object.fromEntries(Object.keys(ID).map((k) => [ID[k], { state: 'playing', attributes: {
  friendly_name: NAME[k], media_title: SONG[k], media_artist: ARTIST[k], supported_features: 21437 } }]));

// The card with that template gets its player slots (media_player_1 …) by setConfig, in the page only.
const setSlots = (pg, template, slots, extra) => pg.evaluate(([template, slots, extra]) => {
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

// Browser helpers. A now-playing row by its slot key (mp1 = slot 1 …), the left part of the row, away from the buttons.
const rowAt = (key) => {
  const r = window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0 && x.getAttribute('data-k') === key);
  if (!r) return null;
  r.scrollIntoView({ block: 'center' });
  const b = r.getBoundingClientRect();
  return { x: b.x + b.width * 0.3, y: b.y + b.height / 2 };
};
const badgeAt = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_media_group')
    && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const waveAt = () => {
  const w = window.__pierce('.np-head-wave').find((x) => x.getBoundingClientRect().width > 0);
  if (!w) return null;
  const r = w.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
// The open popup: its header title, its entity (set when it opens from a tile), and the visible texts.
const popup = () => {
  const pop = window.__pierce('casora-popup')[0];
  if (!pop || !pop.hasAttribute('open')) return null;
  const vis = (n) => n.getBoundingClientRect().height > 0;
  const leaves = [];
  window.__pierce('*', pop.shadowRoot || pop).forEach((n) => {
    if (!n.children.length && vis(n) && n.textContent.trim()) leaves.push(n.textContent.replace(/\s+/g, ' ').trim());
  });
  const t = pop.shadowRoot && pop.shadowRoot.querySelector('.header-title');
  return { title: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', entity: pop._casoraEntity || null, leaves };
};
// The wave list shows its rows only while it is open; a closed popup may have shut it again.
const rowsShown = (pg) => pg.evaluate(() => !!window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0));
const dialogOpen = () => window.__pierce('ha-more-info-dialog').length > 0;

const tapAt = (pg, mobile, p) => (mobile ? pg.touchscreen.tap(p.x, p.y) : pg.mouse.click(p.x, p.y));
const rowOf = (pg, key) => stable(pg, rowAt, key, { max: 8000, until: (v) => v != null });
// Closes the popup and waits until it is gone (its element stays in the page, so: until no popup is open).
const closePopup = async (pg) => {
  await pg.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  await stable(pg, popup, null, { max: 4000, until: (v) => v === null });
};
// Waits until a popup is open and its content has stopped changing; returns it, and whether the HA dialog opened instead.
const afterTap = async (pg) => {
  const p = await stable(pg, popup, null, { max: 9000, quiet: 1200 });
  const dlg = await pg.evaluate(dialogOpen).catch(() => false);
  return { p, dlg };
};
// A Player popup of one player: its own name and its own song, and no other player's name. Language-free.
const playerPopup = (r, k, others = []) => !!r.p && !r.dlg && r.p.title === NAME[k] && r.p.leaves.includes(SONG[k])
  && others.every((o) => !r.p.leaves.some((t) => t.includes(NAME[o])));

const ALL = Object.keys(NAME);
// Desktop: the Home room card, the room view and the wave menu.
const dk = await open({ width: 1440, height: 1000, theme: 'Casora', dark: false, lang: process.env.CASORA_QA_LANG });
usePage(dk.page);
await dashboard(dk.page, dash.url + '/home', 3);
await fakeStates(dk.page, fakes(), { sticky: true });

// ── Home, wide screen, now-playing off: the rows of two players, the media badge ──
await need('Home: the room card takes the two fake players', await setSlots(dk.page, 'casora_room', [ID.a, ID.b],
  { show_now_playing: false, show_media: true }));
await stable(dk.page, () => ['mp1', 'mp2'].every((k) => !!window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0 && x.getAttribute('data-k') === k)) || null, null,
  { max: 8000, until: (v) => v === true });
{
  const p = await rowOf(dk.page, 'mp2');
  await need('Home: the row of slot 2 is on the page', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Home: a tap on the second of two players opens that player\'s Player popup (its name and song, not the other one)',
    playerPopup(r, 'b', ['a']), r);
  await closePopup(dk.page);
}
{
  const p = await rowOf(dk.page, 'mp1');
  await need('Home: the row of slot 1 is on the page', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Home: a tap on the first of two players opens its own Player popup (not the other one)',
    playerPopup(r, 'a', ['b']), r);
  await closePopup(dk.page);
}
{
  const p = await dk.page.evaluate(badgeAt);
  await need('Home: the media badge is on the page', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Media badge: still opens the Media list, with both players in it (their songs), not one player\'s popup',
    !r.dlg && !!r.p && r.p.entity !== ID.a && [SONG.a, SONG.b].every((x) => r.p.leaves.some((t) => t.includes(x))), r);
  await closePopup(dk.page);
}

// ── Room view, now-playing on (its wave list): a player with a tile in the room, the same player's popup from its row,
// a player without a tile, two speakers in one row ──
await dashboard(dk.page, dash.url + '/' + room.path, 1);
await fakeStates(dk.page, fakes(), { sticky: true });
await need('room view: the room card takes the four fake players', await setSlots(dk.page, 'casora_room',
  [ID.c, ID.d, ID.s1, ID.s2], { show_now_playing: true, show_media: true }));
// The room's tile for player C: added to the page's dashboard config (what the tile search reads). Not rendered, so its
// own tap is not used: the row finds this tile and opens the popup the tile would open.
const TILE = { type: 'custom:button-card', template: 'casora_media', entity: ID.c };
await dk.page.evaluate(([tile, view]) => {
  const orig = window._casoraCfgOnce;
  window.__qaOrigCfg = orig;
  const wrapped = function (h, url) {
    return orig(h, url).then((cfg) => {
      const c = JSON.parse(JSON.stringify(cfg));
      const v = (c.views || []).find((x) => x.path === view);
      if (v) (v.cards || (v.cards = [])).push(tile);
      return c;
    });
  };
  wrapped.forget = orig.forget;
  window._casoraCfgOnce = wrapped;
}, [TILE, room.path]);
{
  const w = await dk.page.evaluate(waveAt);
  await need('room view: the wave icon is on the page', w);
  await tapAt(dk.page, false, w);
}
{
  const p = await rowOf(dk.page, 'mp1');
  await need('Room with a tile: the row of slot 1 (player C) is in the wave list', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Room with a tile: the row of player C opens its Player popup, with the tile\'s entity',
    playerPopup(r, 'c', ['a', 'b', 'd']) && r.p.entity === ID.c, r);
  await closePopup(dk.page);
}
await dk.page.evaluate(() => { if (window.__qaOrigCfg) window._casoraCfgOnce = window.__qaOrigCfg; });
{
  if (!(await rowsShown(dk.page))) await tapAt(dk.page, false, await dk.page.evaluate(waveAt));
  const p = await rowOf(dk.page, 'mp2');
  await need('Room: the row of slot 2 (player D, no tile) is in the wave list', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Room without a tile: a player opens its own Player popup, not the HA dialog or the Media list',
    playerPopup(r, 'd', ['a', 'b', 'c', 's1', 's2']) && r.p.entity === null, r);
  await closePopup(dk.page);
}
{
  if (!(await rowsShown(dk.page))) await tapAt(dk.page, false, await dk.page.evaluate(waveAt));
  const p = await rowOf(dk.page, 'mp3');
  await need('Room: the row of the two speakers (one row, same song) is in the wave list', p);
  await tapAt(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Two speakers in one row: a tap opens the first speaker\'s Player popup',
    !r.dlg && !!r.p && r.p.title === NAME.s1, r);
  await closePopup(dk.page);
}

// ── Wave menu (desktop, Home, now-playing on): the second player's row opens its Player popup ──
await dashboard(dk.page, dash.url + '/home', 3);
await fakeStates(dk.page, fakes(), { sticky: true });
await need('Wave: the Home room card takes the fake players with now-playing on', await setSlots(dk.page, 'casora_room', [ID.a, ID.b],
  { show_now_playing: true, show_media: true }));
{
  const w = await dk.page.evaluate(waveAt);
  await need('Wave: the wave icon is on the page', w);
  await tapAt(dk.page, false, w);
  const row = await rowOf(dk.page, 'mp2');
  await need('Wave: the row of slot 2 is in the wave menu', row);
  await tapAt(dk.page, false, row);
  const r = await afterTap(dk.page);
  await check('Wave menu: the second player opens its Player popup', playerPopup(r, 'b', ['a']), r);
  await closePopup(dk.page);
}
await dk.browser.close();

// ── Phone (now-playing list, touch): the second player's row opens its Player popup ──
const ph = await open({ width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true, theme: 'Casora', lang: process.env.CASORA_QA_LANG });
usePage(ph.page);
await dashboard(ph.page, phone.url + '/home', 2);
await fakeStates(ph.page, fakes(), { sticky: true });
await need('Phone: the now-playing card takes the two fake players', await setSlots(ph.page, 'casora_mobile_now_playing', [ID.a, ID.b]));
{
  const row = await rowOf(ph.page, 'mp2');
  await need('Phone: the row of slot 2 is on the page', row);
  await tapAt(ph.page, true, row);
  const r = await afterTap(ph.page);
  await check('Phone: a tap on the second player\'s row opens its Player popup', playerPopup(r, 'b', ['a']), r);
  await closePopup(ph.page);
}

await finish();
