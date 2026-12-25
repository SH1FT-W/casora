// @zustand: arbeit
// @parallel: allein   (writes the qa-arbeit Home card (now-playing switch, one more player) and restores it at the end)
// @deckt: custom_components/casora/scripts/local/09-weich-wiedergabe.js#open custom_components/casora/scripts/local/10-weich-welle.js#pe custom_components/casora/scripts/local/01-basis.js#openViaCard
// A tap on an active player did not always open that player's Player popup. On Home (wide screen) it opened the Media
// list; on the phone and in the wave menu it opened a Player popup without the Media library row and without the
// "Playing" line; a player without a tile on the Home card opened the Media list too. Expected: the Player popup, as from
// its tile, with the Media library row when the player can be browsed. The media badge still opens the Media list.
// The players come from the house, not from names: the Home card's slots 1 and 2 must hold playing players (their rows
// are the keys mp1 and mp2); a playing player that no dashboard shows as a tile goes into slot 6 of the Home card for this
// test only (row mp6). Rows are found by their slot key.
import { open, casoraDashboards, dashboard, stable, check, need, finish, usePage, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const all = await casoraDashboards();
const dash = all.find((d) => d.url === 'qa-arbeit');
const phone = all.find((d) => d.url === 'qa-arbeit-mobile');
await need('dashboards qa-arbeit and qa-arbeit-mobile', dash && phone);

const c = await ws();
const d0 = await c.cmd({ type: 'lovelace/config', url_path: dash.url });
const p0 = await c.cmd({ type: 'lovelace/config', url_path: phone.url });
const states = await c.cmd({ type: 'get_states' });
c.close();
let restored = false;
atFinish(async () => {
  if (restored) return;
  restored = true;
  const c2 = await ws();
  await c2.cmd({ type: 'lovelace/config/save', url_path: dash.url, config: d0 });
  c2.close();
});

// The variables of the first card with that template (in the given view, or all views).
const varsOf = (cfg, tpl, view) => {
  let found = null;
  const walk = (o) => {
    if (found || !o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if ([].concat(o.template || []).includes(tpl) && o.variables) { found = o.variables; return; }
    Object.values(o).forEach(walk);
  };
  walk((cfg.views || []).filter((v) => !view || v.path === view));
  return found;
};
const homeVars = varsOf(d0, 'casora_room', 'home');
const phoneVars = varsOf(p0, 'casora_mobile_now_playing');
const playing = (id) => { const s = states.find((x) => x.entity_id === id); return !!s && s.state === 'playing'; };
const slot1 = homeVars && homeVars.media_player_1, slot2 = homeVars && homeVars.media_player_2;
await need('Home card: slots 1 and 2 hold two playing players', slot1 && slot2 && playing(slot1) && playing(slot2));
await need('phone now-playing card: slot 2 is the same player as on Home', phoneVars && phoneVars.media_player_2 === slot2);
const shown = (id) => JSON.stringify(d0).includes(id) || JSON.stringify(p0).includes(id);
const loose = states.find((s) => s.entity_id.startsWith('media_player.') && s.state === 'playing' && !shown(s.entity_id));
await need('a playing player that no dashboard shows as a tile', loose);

// The Home card: now-playing on or off, and the player without a tile as one more row.
const setHome = async (np) => {
  const d = JSON.parse(JSON.stringify(d0));
  const v = varsOf(d, 'casora_room', 'home');
  v.show_now_playing = np;
  v.media_player_6 = loose.entity_id;
  const c3 = await ws();
  await c3.cmd({ type: 'lovelace/config/save', url_path: dash.url, config: d });
  c3.close();
};

// Browser helpers (run in the page). Coordinates of the media badge, a visible row by its slot key, the wave icon, and
// the open Player popup's text.
const badgeAt = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_badge_media_group')
    && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
// A now-playing row by its slot key (mp1 = slot 1 …); the left part of the row, away from the buttons.
const rowAt = (key) => {
  const r = window.__pierce('.r').find((x) => x.getBoundingClientRect().height > 0 && x.getAttribute('data-k') === key);
  if (!r) return null;
  r.scrollIntoView({ block: 'center' });
  const b = r.getBoundingClientRect();
  return { x: b.x + b.width * 0.3, y: b.y + b.height / 2 };
};
const waveAt = () => {
  const w = window.__pierce('.np-head-wave').find((x) => x.getBoundingClientRect().width > 0);
  if (!w) return null;
  const r = w.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const popup = () => {
  const pop = window.__pierce('casora-popup')[0];
  if (!pop || !pop.hasAttribute('open')) return null;
  const vis = (n) => n.getBoundingClientRect().height > 0;
  const leaves = [];
  window.__pierce('*', pop.shadowRoot || pop).forEach((n) => {
    if (!n.children.length && vis(n) && n.textContent.trim()) leaves.push(n.textContent.replace(/\s+/g, ' ').trim());
  });
  const t = pop.shadowRoot && pop.shadowRoot.querySelector('.header-title');
  return { title: t ? t.textContent.replace(/\s+/g, ' ').trim() : '', leaves };
};
const dialogOpen = () => window.__pierce('ha-more-info-dialog').length > 0;

const tap = (pg, mobile, p) => (mobile ? pg.touchscreen.tap(p.x, p.y) : pg.mouse.click(p.x, p.y));
const rowOf = (pg, key) => stable(pg, rowAt, key, { max: 8000, until: (v) => v != null });
const closePopup = async (pg) => {
  await pg.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  await pg.waitForTimeout(900);
};
// Waits until a popup is open and its text has stopped changing (a Player popup fills in after it opens); returns its
// title and text, and whether the HA dialog opened instead.
const afterTap = async (pg) => {
  const p = await stable(pg, popup, null, { max: 9000, quiet: 1200 });
  const dlg = await pg.evaluate(dialogOpen).catch(() => false);
  return { p, dlg };
};
// A Player popup: its playing line and its Media library row (the player can be browsed). Not the Media list.
const playerPopup = (r) => !!r.p && r.p.leaves.includes('Speelt') && r.p.leaves.includes('Mediatheek') && !r.dlg;

// ── Desktop Home (now-playing off): two playing players, the player without a tile, the media badge ──
await setHome(false);
const dk = await open({ width: 1440, height: 1000, theme: 'Casora' });
usePage(dk.page);
await dashboard(dk.page, dash.url + '/home', 3);
{
  const p = await rowOf(dk.page, 'mp2');
  await need('Home: the row of slot 2 is on the page', p);
  await tap(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Home: a tap on the second of two playing players opens its Player popup (Playing line, Media library)',
    playerPopup(r), r);
  await closePopup(dk.page);
}
{
  const p = await rowOf(dk.page, 'mp1');
  await need('Home: the row of slot 1 is on the page', p);
  await tap(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Home: a tap on the first of two playing players opens its Player popup (Playing line, Media library)',
    playerPopup(r), r);
  await closePopup(dk.page);
}
{
  const p = await rowOf(dk.page, 'mp6');
  await need('Home: the row of the player without a tile is on the page', p);
  await tap(dk.page, false, p);
  const r = await afterTap(dk.page);
  // Its own popup, not the HA dialog and not the Media list. The Media library row only if the player can be browsed.
  await check('Room without a tile: the player opens its Player popup, not the HA dialog or the Media list',
    !!r.p && r.p.title !== 'Media' && r.p.leaves.includes('Speelt') && !r.dlg, r);
  await closePopup(dk.page);
}
{
  const p = await dk.page.evaluate(badgeAt);
  await need('Home: the media badge is on the page', p);
  await tap(dk.page, false, p);
  const r = await afterTap(dk.page);
  await check('Media badge: still opens the Media list (title Media)', r.p && r.p.title === 'Media', r);
  await closePopup(dk.page);
}

// ── Wave menu (desktop, now-playing on): the second player's row opens its Player popup ──
await setHome(true);
await dashboard(dk.page, dash.url + '/home', 3);
{
  const w = await dk.page.evaluate(waveAt);
  await need('Wave: the wave icon is on the page', w);
  await tap(dk.page, false, w);
  const row = await rowOf(dk.page, 'mp2');
  await need('Wave: the row of slot 2 is in the wave menu', row, 'no row');
  await tap(dk.page, false, row);
  const r = await afterTap(dk.page);
  await check('Wave menu: the second player opens its Player popup (Playing line, Media library)', playerPopup(r), r);
  await closePopup(dk.page);
}
await dk.browser.close();

// ── Phone (now-playing list, touch): the second player's row opens its Player popup ──
const ph = await open({ width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true, theme: 'Casora' });
usePage(ph.page);
await dashboard(ph.page, phone.url + '/home', 2);
{
  const row = await rowOf(ph.page, 'mp2');
  await need('Phone: the row of slot 2 is on the page', row, 'no row');
  await tap(ph.page, true, row);
  const r = await afterTap(ph.page);
  await check('Phone: a tap on the second player\'s row opens its Player popup (Playing line, Media library)', playerPopup(r), r);
  await closePopup(ph.page);
}

await finish();
