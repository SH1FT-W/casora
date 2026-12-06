// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/01-basis.js
// Review 2 (01.11.2026), group „counts & logic“: Home's light badge said „3 An“ (lamps), the light tile „2 An“ (rooms), the
// popup „2 von 10 Räumen an“; the Klima badge's „Jalousien“ counted every cover (7), the blinds tile and popup 6.
// Now badge, tile and popup count from one source (window.casoraLightTally / casoraClimateBlinds): rooms with the word,
// the blinds of the tile. Owner (01.11.2026): light counts lamps everywhere, never rooms – a room page's light badge
// and tile said „2 Räume an“ (the room's group held sub-groups). Desktop, Home and a room of qa-arbeit (or CASORA_QA_DASH).
import { open, ready, check, need, finish, dashboard, fakeStates, studio, usePage } from './lib.mjs';

const DASH = process.env.CASORA_QA_DASH || 'qa-arbeit';
const { page } = await open({ width: 1440, height: 900, dark: false });
await ready(page, '/' + DASH + '/home', () => window.__pierce && window.__pierce('button-card').length > 3);
await page.waitForTimeout(4000);

const read = () => page.evaluate(() => {
  const cards = window.__pierce('button-card').filter((x) => x.getBoundingClientRect().width > 0);
  const tpl = (x) => [].concat((x._config || {}).template || []);
  const txt = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const badge = cards.find((x) => tpl(x).includes('casora_badge_light_group'));
  const tile = cards.find((x) => tpl(x).includes('casora_light') && /^light\./.test((x._config || {}).entity || ''));
  const h = document.querySelector('home-assistant').hass;
  const tally = (el) => el && window.casoraLightTally(el._stateObj || null, h.states, h, el._evaledVariables
    ? Object.fromEntries(Object.entries(el._evaledVariables).map(([k, v]) => [k, v && typeof v === 'object' && 'value' in v ? v.value : v])) : el._config.variables || {});
  const blinds = window.casoraClimateBlinds ? window.casoraClimateBlinds(h, h.user, true, true) : null;
  const bt = window.casoraBlindsTile ? window.casoraBlindsTile() : null;
  const tileBlinds = bt && window._casoraSecCovers ? window._casoraSecCovers.singles(h.states, (bt.variables || {}).covers && bt.variables.covers.length > 1 ? bt.variables.covers : [bt.entity]) : null;
  const tr = window.casoraTr || ((x) => x);
  const said = ['Alle an', 'Alle aus', 'An', 'Aus', 'Offline'].map(tr);
  return {
    said,
    badge: badge ? txt(badge.shadowRoot.querySelector('.badge-sub')) : null, badgeT: tally(badge),
    tile: tile ? txt(tile.shadowRoot.querySelector('#state .sf-f')) || txt(tile.shadowRoot.querySelector('#state')) : null, tileT: tally(tile),
    onBadge: tally(badge) ? tr(tally(badge).on + ' an') : null, onTile: tally(tile) ? tr(tally(tile).on + ' an') : null,
    blinds: blinds && blinds.slice().sort(), tileBlinds: tileBlinds && tileBlinds.slice().sort(),
  };
});
const r = await read();
await need('Home: light badge and tile found', r.badge && r.tile, r);
// The words of the shared count in the page's language (the Test HA runs Dutch); " · N offline" may follow.
const wordOf = (r, s, on) => { const w = String(s).split(' · ')[0]; return r.said.includes(w) || w === on; };
await check('light badge: lamps („n An“), never rooms', wordOf(r, r.badge, r.onBadge), r.badge);
await check('light tile: lamps („n An“), never rooms', wordOf(r, r.tile, r.onTile), r.tile);
await check('badge and tile count lamps', r.badgeT && r.tileT && r.badgeT.kind === 'lamps' && r.tileT.kind === 'lamps', r);
if (r.badgeT && r.tileT && r.badgeT.tot === r.tileT.tot) await check('same set: same number', r.badge === r.tile, r);
if (r.tileBlinds) await check('Klima „Jalousien“: the blinds tile\'s blinds', JSON.stringify(r.blinds) === JSON.stringify(r.tileBlinds), r);

// A room page: its header's light badge and its light tile count the room's lamps.
const views = await page.evaluate(async (d) => (await document.querySelector('home-assistant').hass.callWS({ type: 'lovelace/config', url_path: d })).views
  .map((v, i) => ({ path: v.path || String(i), light: /casora_light\b/.test(JSON.stringify(v)) })), DASH);
let roomDone = false;
for (const v of views.slice(1).filter((x) => x.light)) {
  await ready(page, '/' + DASH + '/' + v.path, () => window.__pierce && window.__pierce('button-card').length > 3);
  await page.waitForTimeout(3000);
  const q = await read();
  if (!q.badge || !q.tile) continue;
  await check('room „' + v.path + '“: light badge counts lamps', wordOf(q, q.badge, q.onBadge) && q.badgeT && q.badgeT.kind === 'lamps', q);
  await check('room „' + v.path + '“: light tile counts lamps', wordOf(q, q.tile, q.onTile) && q.tileT && q.tileT.kind === 'lamps', q);
  roomDone = true;
  break;
}
await check('a room with a light badge and tile found', roomDone);

// One lamp count on every surface (the badge, the tile, the popup heading and rows, the old popup's heading, the Studio
// preview): the same number on and the same number offline, also with a lamp Home Assistant cannot reach. Language
// neutral: numbers are compared, the badge and tile words are the shared count's words through the dashboard translation.
// First as the house is, then with one lamp of each scope made Unavailable in the browser (nothing is saved).
const lightViews = views.filter((v) => v.light);
const surfaces = (pg) => pg.evaluate(() => {
  const h = document.querySelector('home-assistant').hass;
  const cards = window.__pierce('button-card').filter((x) => x.getBoundingClientRect().width > 20);
  const tpl = (x) => [].concat((x._config || {}).template || []);
  const txt = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const vars = (el) => (el._evaledVariables ? Object.fromEntries(Object.entries(el._evaledVariables).map(([k, v]) => [k, v && typeof v === 'object' && 'value' in v ? v.value : v])) : el._config.variables || {});
  const badge = cards.find((x) => tpl(x).includes('casora_badge_light_group'));
  const tile = cards.find((x) => tpl(x).includes('casora_light') && /^light\./.test((x._config || {}).entity || ''));
  const tally = (el) => el && window.casoraLightTally(el._stateObj || null, h.states, h, vars(el));
  const ids = badge ? window._casoraLightTallyIds(badge._stateObj || null, h.states, h, vars(badge)) : [];
  const want = (t) => t && window.casoraTr(window.casoraLightTallyText(t));
  const bt = tally(badge), tt = tally(tile);
  const pos = (el) => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  return { ids, tileId: tile && (tile._config || {}).entity, bt, tt, badge: badge ? txt(badge.shadowRoot.querySelector('.badge-sub')) : null, tile: tile ? txt(tile.shadowRoot.querySelector('#state .sf-f')) || txt(tile.shadowRoot.querySelector('#state')) : null,
    badgeWant: want(bt), tileWant: want(tt), at: badge ? pos(badge) : null };
});
const popupText = async (pg, at) => {
  await pg.evaluate(() => window.casoraPopup && window.casoraPopup.close && window.casoraPopup.close());
  await pg.waitForTimeout(600);
  await pg.mouse.move(at.x, at.y); await pg.mouse.down(); await pg.waitForTimeout(900); await pg.mouse.up();
  await pg.waitForTimeout(2500);
  return pg.evaluate(() => {
    const T = (s) => window.__pierce(s).map((x) => x.textContent.replace(/\s+/g, ' ').trim());
    const rows = window.__pierce('.lps-row small').map((x) => x.textContent.replace(/\s+/g, ' ').trim());
    const c = window._casoraLightSoft && window._casoraLightSoft.cur;
    // A room page's badge opens the house's popup with its room picked (scopeOf in 03-popups.js): that page lists the
    // room's lamps, not the rooms. Only a popup with rooms and none picked is the house's list.
    const f = c && window._casoraLF ? window._casoraLF[c.gid] : undefined;
    const sel = f !== undefined ? f : c && c.init;
    const house = !!(c && c.rooms && !(sel >= 0 && c.rooms[sel]));
    return { head: T('.lps-lbl')[0] || null, old: T('.lp-st')[0] || null, rows, rooms: house ? c.rooms.map((r) => r.lights) : null };
  });
};
// What the shared count says, as the numbers a heading or a row may show.
const ints = (s) => String(s || '').split(' · ').filter((x) => !/%/.test(x)).join(' ').match(/\d+/g)?.map(Number) || [];
// One lamp: the heading has no count (roomV3: „Lampen im Raum“ alone), its row says On, Off or Offline.
const headOk = (txt, t) => { const n = ints(txt); const d = t.dead || 0;
  return t.tot <= 1 || (d && d >= t.tot) ? n.length === 0 : n[0] === t.on && (n.length === 3 ? n[2] === d : d === 0 && n.length === 2); };
const rowOk = (txt, t) => { const n = ints(txt); const d = t.dead || 0; const off = String(txt).split(' · ').find((x) => /offline/i.test(x)) || '';
  if (d && d >= t.tot) return n.length === 0 && /offline/i.test(txt);
  return (d ? ints(off)[0] === d : !/offline/i.test(txt)) && (n.length >= 2 ? n[0] === t.on : t.on <= 1); };
const pgOld = (await open({ width: 1440, height: 900, dark: false, theme: 'default' })).page;
const pgSoft = (await open({ width: 1440, height: 900, dark: false })).page;
// With a lamp unavailable: the first three light pages that have a lamp besides the tile's own entity (a room whose one
// lamp is the tile's entity has none to make unavailable; that lamp offline makes the whole tile Offline instead).
let offlineRooms = 0;
for (const offline of [false, true]) {
  let done = 0;
  for (const v of offline ? lightViews : lightViews.slice(0, 3)) {
    if (done >= 3) break;
    const tag = (offline ? 'one lamp unavailable, ' : '') + '„' + v.path + '“: ';
    let skip = false;
    for (const [pg, old] of [[pgSoft, false], [pgOld, true]]) {
      usePage(pg);
      await dashboard(pg, DASH + '/' + v.path, 3);
      let s = await surfaces(pg);
      // The card's variables are evaluated a moment after the card shows: wait for its lamps.
      for (let i = 0; i < 10 && !s.ids.length; i++) { await pg.waitForTimeout(500); s = await surfaces(pg); }
      // A lamp that is not the tile's own entity (that one would make the whole tile Offline, a different thing).
      const lost = s.ids.find((x) => x !== s.tileId);
      if (offline && !lost) { console.log('  info   ' + tag + 'no lamp besides the tile\'s own (' + s.ids.join(', ') + '), next page'); skip = true; break; }
      if (offline && lost) {
        await fakeStates(pg, { [lost]: { state: 'unavailable' } }, { sticky: true });
        await pg.waitForTimeout(1500);
        s = await surfaces(pg);
      }
      if (!s.bt) continue;
      if (!old) {
        await check(tag + 'badge says the shared count', s.badge === s.badgeWant, { badge: s.badge, want: s.badgeWant });
        if (s.tt && s.tt.tot === s.bt.tot) await check(tag + 'tile says the same', s.tile === s.tileWant && s.tile === s.badge, { tile: s.tile, want: s.tileWant, badge: s.badge });
      }
      const p = await popupText(pg, s.at);
      console.log('  info   ' + tag + (old ? 'old popup' : 'popup') + ': badge „' + s.badge + '“, tile „' + s.tile + '“, ' + (old ? 'heading „' + p.old : 'heading „' + p.head + '“, first row „' + (p.rows[0] || '')) + '“');
      if (old) await check(tag + 'old popup heading says the tile\'s words', p.old != null && p.old === s.badgeWant, { old: p.old, want: s.badgeWant });
      else if (p.rooms) {
        // House popup: the heading counts the lamps of all rooms, each row its room's lamps.
        const ids = [...new Set(p.rooms.flat())];
        const ht = await pg.evaluate((l) => window.casoraLightTally(null, document.querySelector('home-assistant').hass.states, null, { lights: l }), ids);
        await check(tag + 'house popup heading names on and offline', headOk(p.head, ht), { head: p.head, ht });
        for (let i = 0; i < p.rooms.length; i++) {
          const rt = await pg.evaluate((l) => window.casoraLightTally(null, document.querySelector('home-assistant').hass.states, null, { lights: l }), p.rooms[i]);
          await check(tag + 'house popup row ' + (i + 1) + ' names on and offline', rowOk(p.rows[i], rt), { row: p.rows[i], rt });
        }
      } else await check(tag + 'room popup heading says what the badge says (on, offline)', p.head != null && headOk(p.head, s.bt), { head: p.head, bt: s.bt });
    }
    if (skip) continue;
    done++;
    if (offline && v !== lightViews[0]) offlineRooms++;
    // The Studio preview of Home (its lights badge and light tile) as the dashboard's Home.
    if (v === lightViews[0]) {
      const o = await open({ width: 1440, height: 900 });
      usePage(o.page);
      await studio(o.page, DASH);
      usePage(pgSoft);
      await dashboard(pgSoft, DASH + '/' + v.path, 3);
      let d = await surfaces(pgSoft);
      if (offline) {
        await fakeStates(pgSoft, { [d.ids.find((x) => x !== d.tileId)]: { state: 'unavailable' } }, { sticky: true });
        await pgSoft.waitForTimeout(1500);
        d = await surfaces(pgSoft);
      }
      usePage(o.page);
      // Sticky like the dashboard's: every real state change hands the Studio HA's states anew (set hass, _liveRefresh)
      // and redraws the preview – a lamp set on the panel's hass alone was back before the preview was read.
      const lost = offline ? d.ids.find((x) => x !== d.tileId) : null;
      if (lost) await fakeStates(o.page, { [lost]: { state: 'unavailable' } }, { sticky: true });
      const st = await o.page.evaluate(async () => {
        const p = window.__panel();
        p._room = 0; p._renderTabs && p._renderTabs(); p._renderForm();
        await new Promise((r) => setTimeout(r, 1500));
        const q = window.__pierce('.mini-badges .pbadge[data-mk="b:lights"] .ptext')[0];
        const t = window.__pierce('.mtile').find((x) => /^Verlichting|^Beleuchtung|^Lighting/.test(x.textContent.trim()) && x.querySelector('.mstate'));
        const ms = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : null);
        return { badge: ms(q), tile: t ? ms(t.querySelector('.mstate')) : null };
      });
      console.log('  info   Studio: badge „' + st.badge + '“, tile „' + st.tile + '“; dashboard: badge „' + d.badge + '“, tile „' + d.tile + '“');
      await check(tag + 'Studio preview badge says what the dashboard says', st.badge === d.badge, { studio: st.badge, dashboard: d.badge });
      await check(tag + 'Studio preview tile says what the dashboard says', st.tile === d.tile, { studio: st.tile, dashboard: d.tile });
    }
  }
}
await check('one lamp unavailable: a room page besides Home checked', offlineRooms > 0, { offlineRooms });
await finish();
