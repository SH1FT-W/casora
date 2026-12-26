// @zustand: arbeit
// @parallel: ui
// @deckt: dashboards/casora/button_card_templates.json#casora_room custom_components/casora/scripts/layout-offsets.js
// Reported: on 1280x720 the hero (weather, room title, first badge row) sat up to 87 px higher in one room than in
// another, and moved again when a badge row opened. Expected: on one screen size the hero has the same top on Home, in
// rooms with and without badges and in every badge row state (closed, lights, climate, media), the badges clear the tiles at 100 % and 130 %
// text size, and on Home a long welcome text leaves the badge row where it was. Positions are read from the screen only.
import { open, casoraDashboard, dashboard, fakeStates, check, need, finish, stable } from './lib.mjs';

const dash = await casoraDashboard((d) => /"casora_room"/.test(JSON.stringify(d.config)));
await need('Casora dashboard with room card', dash);

// The first view is Home (its own case below); every other view that holds a room card is a room.
const cfgViews = dash.config.views || [];
const paths = cfgViews.map((v, i) => v.path || String(i));
const homeView = paths[0];
const roomViews = cfgViews.slice(1).map((v, i) => ({ v, p: paths[i + 1] }))
  .filter((x) => /"casora_room"/.test(JSON.stringify(x.v))).map((x) => x.p);
await need('Home view and at least two room views', homeView && roomViews.length >= 2);

const TOL = 0.5, GAP_100 = 27.5, GAP_130 = 17;
const LONG = 'Good afternoon, Samantha, Alexander and Christina', EVENT = 'Dentist tomorrow 10:30 · Bin day tomorrow';
const SCREENS = [
  { id: '1280x800 touch', w: 1280, h: 800, touch: true, home: true },
  { id: '1280x720 mouse', w: 1280, h: 720, tz: true, home: true },
  { id: '1024x768 touch', w: 1024, h: 768, touch: true },
  { id: '1006x528 touch', w: 1006, h: 528, touch: true },
  { id: '1006x528 mouse', w: 1006, h: 528 },
  { id: '1440x900 mouse', w: 1440, h: 900, home: true, title: 324 },
  { id: '1920x1080 mouse', w: 1920, h: 1080, title: 388.8 },
  { id: '800x1280 portrait mouse', w: 800, h: 1280, title: 460.8, titleOnly: true },
];

// One measure: positions on the screen of the visible room card in this view (re-found at each call, since the
// room card redraws) and of the nav bar and tile rows. Badge rows count only when they hold badges (height > 8).
const measure = () => {
  const vis = (e) => { if (!e) return null; const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  const seg = (r) => (r ? { t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 } : null);
  const nav = window.__pierce('casora-nav-bar').map((n) => n.shadowRoot && seg(vis(n.shadowRoot.querySelector('.bar')))).find(Boolean) || null;
  const tiles = window.__pierce('casora-smart-row').flatMap((s) => (s._wrappers || []).map(vis))
    .filter((r) => r && r.height > 20).map((r) => r.top);
  // On touch the card's host has no height, so the visible test looks at #container inside it.
  const host = window.__pierce('button-card').find((b) => [].concat((b._config && b._config.template) || []).includes('casora_room')
    && vis(b.shadowRoot && b.shadowRoot.querySelector('#container')));
  const out = { host: !!host, nav: nav && nav.b, tiles: tiles.length ? Math.min(...tiles) : null,
    tz: document.documentElement.style.getPropertyValue('--casora-tz') };
  if (!host) return out;
  const sr = host.shadowRoot, rows = {};
  sr.querySelectorAll('#container > [id^="badges"]').forEach((e) => { const s = seg(vis(e)); if (s && s.b - s.t > 8) rows[e.id] = s; });
  const bottoms = Object.values(rows).map((s) => s.b);
  const ti = vis(sr.querySelector('#name')) ? sr.querySelector('#name') : sr.querySelector('#n');
  return { ...out, fs: ti ? parseFloat(getComputedStyle(ti).fontSize) : null, temp: seg(vis(sr.querySelector('#temperature'))),
    title: seg(vis(sr.querySelector('#name')) || vis(sr.querySelector('#n'))), welcome: !!vis(sr.querySelector('#n')), rows,
    low: bottoms.length ? Math.max(...bottoms) : null };
};

// Wait until the positions have not changed for quiet ms (Home Assistant's own top bar leaves late and shifts everything by 56 px).
const settle = (pg, quiet = 500) => stable(pg, measure, null, { quiet, step: 200, max: 15000 });

const go = async (pg, view) => {
  await pg.evaluate((u) => { history.pushState(null, '', u); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); },
    `/${dash.url}/${view}`);
  await pg.waitForTimeout(500);
  return settle(pg);
};
const row = (pg, state) => fakeStates(pg, { 'input_select.casora_expanded_row': { state } }, { sticky: true });

// Text size as the Casora setting sets it (--casora-tz), held against the theme's own reset.
const setTz = (pg, z) => pg.evaluate((z) => { const s = document.documentElement.style;
  if (!s.__qaRm) { s.__qaRm = s.removeProperty.bind(s); s.removeProperty = (n) => (n === '--casora-tz' && window.__qaTz ? '' : s.__qaRm(n)); }
  window.__qaTz = z === 100 ? 0 : z; if (z === 100) s.__qaRm('--casora-tz'); else s.setProperty('--casora-tz', String(z / 100)); }, z);

// Home texts, in this browser only: replaces the welcome text and the next-event line, then redraws the room card.
const homeTexts = (pg, o) => pg.evaluate((o) => {
  const w = window;
  w.__orig = w.__orig || { g: w.casoraGreeting, n: w.casoraHomeNext };
  w.casoraGreeting = () => o.greeting;
  w.casoraHomeNext = () => o.event;
  // Same box as the warning line of 55-alerts.js: 34 px pill, 12 px above it.
  w.casoraAlerts = { ...w.casoraAlerts, banner: () => (o.warn ? '<div style="margin-top:12px;height:34px"></div>' : '') };
  window.__pierce('button-card').filter((b) => [].concat((b._config && b._config.template) || []).includes('casora_room'))
    .forEach((b) => b.requestUpdate());
}, o);

const same = (a, b) => a != null && b != null && Math.abs(a - b) <= TOL;
const heroOf = (s) => ({ temp: s.temp ? s.temp.t : null, title: s.title ? s.title.t : null, badges: s.rows.badges ? s.rows.badges.t : null });
// Badge row compared only where both show one (a room without badges has no badge row to compare).
const sameHero = (a, b) => same(a.temp, b.temp) && same(a.title, b.title) && (a.badges == null || b.badges == null || same(a.badges, b.badges));

async function screen(sc) {
  const o = await open({ width: sc.w, height: sc.h, touch: sc.touch, scale: 1, dark: true, theme: 'Casora' });
  const pg = o.page;
  await o.context.addInitScript(() => localStorage.setItem('dockedSidebar', '"always_hidden"'));
  await dashboard(pg, dash.url + '/' + homeView);
  await settle(pg, 1000);
  const L = (s) => `${sc.id}: ${s}`;

  if (sc.titleOnly) {
    const s = await go(pg, roomViews[0]);
    await need(L('room card visible'), s.host && s.title);
    await check(L(`title top ${sc.title} (tolerance 1)`), Math.abs(s.title.t - sc.title) <= 1, s.title.t);
    await o.browser.close();
    return;
  }

  // Walk the rooms: one with badges and tiles (with at least two of its badge rows open and rendered) and one without badges.
  await row(pg, 'none');
  const snaps = [];
  let rowRoom = null, noBadge = null;
  for (const v of roomViews) {
    if (rowRoom && noBadge) break;
    const s = await go(pg, v);
    if (!s.host) continue;
    snaps.push({ v, s });
    if (!s.rows.badges && !noBadge) noBadge = { v, s };
    if (s.rows.badges && s.tiles != null && !rowRoom) {
      const states = { none: s };
      for (const k of ['lights', 'climate', 'media']) { await row(pg, k); states[k] = await settle(pg); }
      await row(pg, 'none');
      const open = ['lights', 'climate', 'media'].filter((k) => states[k].rows['badges_' + k]);
      if (open.length >= 2) rowRoom = { v, states, open };
    }
  }
  await need(L('a room with badges and tiles, with two open badge rows that render'), rowRoom);
  await need(L('a room without badges'), noBadge);
  const ref = heroOf(rowRoom.states.none);

  // Case 1: the same hero in every room and in every badge row state.
  for (const { v, s } of snaps) {
    await check(L(`room ${v} hero as in ${rowRoom.v}`), sameHero(heroOf(s), ref), { room: heroOf(s), ref });
  }
  for (const k of rowRoom.open) {
    await check(L(`${rowRoom.v}, ${k} row open: hero as closed`), sameHero(heroOf(rowRoom.states[k]), ref),
      { open: heroOf(rowRoom.states[k]), ref });
  }

  // Case 2: weather below the nav bar; at 100 % text the badges clear the tiles by 27.5 px.
  const probes = [...snaps.map((x) => [x.v, x.s]), ...rowRoom.open.map((k) => [`${rowRoom.v} ${k} open`, rowRoom.states[k]])];
  for (const [name, s] of probes) {
    await check(L(`${name}: weather below the nav bar`), !!(s.nav != null && s.temp && s.temp.t >= s.nav), { temp: s.temp, nav: s.nav });
    if (s.tiles != null && s.low != null) {
      await check(L(`${name}: badges clear the tiles by ${GAP_100} px`), s.tiles - s.low >= GAP_100, { tiles: s.tiles, low: s.low });
    }
  }

  // Case 3: the title keeps its top on the bigger screens.
  if (sc.title) await check(L(`title top ${sc.title} (tolerance 1)`), Math.abs(ref.title - sc.title) <= 1, ref.title);

  // Case 5: text size 130 %, media open: badges still clear the tiles.
  if (sc.tz) {
    await go(pg, rowRoom.v);
    await row(pg, 'media');
    await setTz(pg, 130);
    const s = await settle(pg);
    await need(L('media row renders at 130 % text'), s.rows.badges_media);
    await check(L(`130 % text, media open: badges clear the tiles by ${GAP_130} px`), s.tiles - s.low >= GAP_130, { tiles: s.tiles, low: s.low });
    await setTz(pg, 100);
    await row(pg, 'none');
  }

  // Case 4: Home with a long welcome text (and with an event line).
  if (sc.home) {
    await go(pg, homeView);
    const cases = { name: { greeting: null, event: '' }, long: { greeting: LONG, event: '' }, event: { greeting: LONG, event: EVENT },
      warn: { greeting: null, event: '', warn: true } };
    const hs = {};
    for (const [k, t] of Object.entries(cases)) { await homeTexts(pg, t); await row(pg, 'none'); hs[k] = await settle(pg); }
    await check(L('Home, welcome text on screen (long and event cases), room name without it'),
      hs.long.welcome && hs.event.welcome && !hs.name.welcome, { name: hs.name.welcome, long: hs.long.welcome, event: hs.event.welcome });
    const bt = (s) => (s.rows.badges ? s.rows.badges.t : null);
    await check(L('Home, room name: hero as in the rooms'), sameHero(heroOf(hs.name), ref), { home: heroOf(hs.name), ref });
    await check(L('Home, long welcome text is printed smaller'), hs.long.fs < hs.name.fs - 1, { long: hs.long.fs, name: hs.name.fs });
    await check(L('Home, long welcome text: first badge row where the room name puts it'), same(bt(hs.long), bt(hs.name)),
      { long: bt(hs.long), name: bt(hs.name) });
    await check(L('Home, event line: only the badge row moves down, weather and title keep their top'),
      same(heroOf(hs.event).temp, heroOf(hs.long).temp) && same(heroOf(hs.event).title, heroOf(hs.long).title)
      && bt(hs.event) != null && bt(hs.event) > bt(hs.long) + 1,
      { event: heroOf(hs.event), long: heroOf(hs.long) });
    for (const k of ['event', 'warn']) {
      await homeTexts(pg, cases[k]);
      await row(pg, 'media');
      const s = await settle(pg);
      if (s.rows.badges_media) await check(L(`Home, ${k} line and media open: badges clear the tiles by ${GAP_100} px`), s.tiles - s.low >= GAP_100, { tiles: s.tiles, low: s.low });
    }
  }
  await o.browser.close();
}

// Three browsers at a time.
const queue = [...SCREENS];
await Promise.all([0, 1, 2].map(async () => {
  for (let sc; (sc = queue.shift());) {
    await screen(sc).catch((e) => check(`${sc.id}: run stopped`, false, String(e && e.message || e).split('\n')[0]));
  }
}));
await finish();
