// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/52-photo-weather.js#_casoraPhotoWx custom_components/casora/panel/casora-panel.js#photoWxMode,photoWxShows,syncPhoneHomePhoto custom_components/casora/panel/casora-panel-settings.js#photowx dashboards/casora/button_card_templates.json#casora_mobile_bg,casora_room
// Wish (#374): the weather effect over the room photos could only be switched for the whole dashboard. Now a choice
// (off / Home only / everywhere) and a switch per room.
// Expected:
//   - dashboard, rain: "Home only" → layer on Home, none in a room; that room switched on → layer; everywhere and the
//     room switched off → none; everywhere → layer; the old switch's values still read (true = everywhere,
//     false = off); off → none, also in a room switched on
//   - phone: the photo shell is Home's photo: layer with "Home only", none with "off"
//   - Studio (English and German): Settings › Look & feel shows three choices, "Everywhere" by default, an old stored
//     false as "Off"; "Home only" lands on every room of the draft; the room's Appearance has "Weather effect in this
//     room": on for Home, off for a room, a tap stores "on" only there, a second tap removes it again; with "Off" the
//     room switch is locked and says where to turn the effects on
// Nothing is stored in HA: the weather goes under the page with fakeStates, the variables into the drawn cards and
// the Studio's unsaved state only.
import { open, usePage, casoraDashboard, dashboard, studio, fakeStates, check, need, finish } from './lib.mjs';
import { ws } from '../ws.mjs';

const dash = await casoraDashboard((d) => /"casora_room"/.test(JSON.stringify(d.config)) && (d.config.views || []).length > 1);
await need('Casora dashboard with room card and two views', dash);

const wxOf = (pg) => pg.evaluate(() => (window.casoraWx ? window.casoraWx({}, 'entity') : '') || '');
let wind = 20;
// A new reading each time, so every card draws again and reads its variables.
const rain = () => ({ state: 'rainy', attributes: { wind_speed: 30 + (wind++ % 2) / 10, wind_speed_unit: 'km/h', wind_bearing: 270 } });
// Is there a layer in the visible hero card?
const layer = (pg, tpl) => pg.evaluate((tpl) => {
  const card = window.__pierce('button-card').find((b) => [].concat((b._config || {}).template || []).includes(tpl)
    && b.getBoundingClientRect().width > 0);
  if (!card) return null;
  const ha = card.shadowRoot && card.shadowRoot.querySelector('ha-card');
  return !!(ha && ha.querySelector(':scope > .casora-pwx'));
}, tpl);
// The choice as the Studio would have stored it, put into the visible hero card only (null = not stored).
const setVars = (pg, tpl, patch) => pg.evaluate(([tpl, patch]) => {
  const card = window.__pierce('button-card').find((b) => [].concat((b._config || {}).template || []).includes(tpl)
    && b.getBoundingClientRect().width > 0);
  if (!card) return false;
  const cfg = JSON.parse(JSON.stringify(card._config));
  cfg.variables = Object.assign({}, cfg.variables, patch);
  card.setConfig(cfg);
  return true;
}, [tpl, patch]);
const shows = async (pg, tpl, wx, patch) => {
  if (!(await setVars(pg, tpl, patch))) return 'no card';
  await fakeStates(pg, { [wx]: rain() }, { sticky: true });
  await pg.waitForTimeout(700);
  return layer(pg, tpl);
};

// ── Desktop ──
{
  const o = await open({ width: 1440, height: 900, dark: false });
  usePage(o.page);
  const pg = o.page;
  const views = dash.config.views || [];
  const hi = Math.max(0, views.findIndex((x) => x && x.path === 'home'));
  const ri = views.findIndex((x, i) => i !== hi && /"casora_room"/.test(JSON.stringify(x)));
  await need('a room view besides Home', ri > -1);
  const url = (i) => '/' + dash.url + '/' + (views[i].path || i);
  const go = async (u) => {
    await pg.evaluate((u) => { history.pushState(null, '', u);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }, u);
    await pg.waitForFunction(() => window.__pierce('button-card').some((b) => [].concat((b._config || {}).template || []).includes('casora_room')
      && b.getBoundingClientRect().width > 0), null, { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(1000);
  };
  await dashboard(pg, dash.url + '/' + (views[hi].path || hi));
  const wx = await wxOf(pg);
  await need('dashboard has a weather entity', /^weather\./.test(wx), wx);
  const R = 'casora_room';

  await check('Home, Home only → layer', await shows(pg, R, wx, { photo_weather: 'home', photo_weather_room: null }) === true);
  await check('Home, Home only but Home switched off → no layer', await shows(pg, R, wx, { photo_weather: 'home', photo_weather_room: 'off' }) === false);
  await check('Home, off → no layer', await shows(pg, R, wx, { photo_weather: 'off', photo_weather_room: null }) === false);

  await go(url(ri));
  await check('room, Home only → no layer', await shows(pg, R, wx, { photo_weather: 'home', photo_weather_room: null }) === false);
  await check('room, Home only and the room switched on → layer', await shows(pg, R, wx, { photo_weather: 'home', photo_weather_room: 'on' }) === true);
  await check('room, everywhere and the room switched off → no layer', await shows(pg, R, wx, { photo_weather: null, photo_weather_room: 'off' }) === false);
  await check('room, everywhere → layer', await shows(pg, R, wx, { photo_weather: null, photo_weather_room: null }) === true);
  await check('room, old switch stored false → no layer', await shows(pg, R, wx, { photo_weather: false, photo_weather_room: null }) === false);
  await check('room, old value true → layer (everywhere)', await shows(pg, R, wx, { photo_weather: true, photo_weather_room: null }) === true);
  await check('room, off and the room switched on → no layer', await shows(pg, R, wx, { photo_weather: 'off', photo_weather_room: 'on' }) === false);
  await o.browser.close().catch(() => {});
}

// ── Phone: the shell shows Home's photo ──
if (dash.phone) {
  const o = await open({ width: 393, height: 852, mobile: true, safari: true, dark: true });
  usePage(o.page);
  const pg = o.page;
  await dashboard(pg, dash.phone.url);
  const wx = await pg.evaluate(() => (window._casoraPhotoWx && window._casoraPhotoWx._phoneWx) || '');
  await need('phone: weather entity', /^weather\./.test(wx), wx);
  const B = 'casora_mobile_bg';
  await check('phone, Home only → layer in the photo shell', await shows(pg, B, wx, { photo_weather: 'home', photo_weather_room: null }) === true);
  await check('phone, off → no layer', await shows(pg, B, wx, { photo_weather: 'off', photo_weather_room: null }) === false);
  await check('phone, everywhere → layer', await shows(pg, B, wx, { photo_weather: null, photo_weather_room: null }) === true);
  await o.browser.close().catch(() => {});
} else console.log('  info   no phone dashboard – phone part skipped');

// ── Studio ──
for (const lang of ['en', 'de']) {
  const o = await open({ width: 1440, height: 900, dark: false, lang });
  usePage(o.page);
  const pg = o.page;
  await studio(pg, dash.url);
  const W = lang === 'de'
    ? { off: 'Aus', home: 'Nur Zuhause', all: 'Überall', room: 'Wettereffekt in diesem Raum', locked: /Wettereffekte sind für dieses Dashboard aus/ }
    : { off: 'Off', home: 'Home only', all: 'Everywhere', room: 'Weather effect in this room', locked: /Weather effects are off for this dashboard/ };
  // Start from "nothing stored" in the draft, whatever the dashboard carries.
  const setAll = (v) => pg.evaluate((v) => { window.__panel()._state.compact.rooms.forEach((r) => {
    r.variables = r.variables || {};
    if (v === null) delete r.variables.photo_weather; else r.variables.photo_weather = v;
    delete r.variables.photo_weather_room; }); }, v);
  const block = async () => {
    await pg.evaluate(() => window.__panel()._csShow('n-look'));
    await pg.waitForFunction(() => !!window.__panel().shadowRoot.querySelector('#pane .cn-block[data-pkey="nb-photowx"] .segopt'), null, { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(600);
    return pg.evaluate(() => {
      const blk = window.__panel().shadowRoot.querySelector('#pane .cn-block[data-pkey="nb-photowx"]');
      if (!blk) return null;
      const opts = [...blk.querySelectorAll('.seg .segopt')];
      const on = opts.find((b) => b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true');
      return { opts: opts.map((b) => b.textContent.trim()), on: on ? on.textContent.trim() : '', switches: blk.querySelectorAll('[role="switch"]').length };
    });
  };
  const stored = () => pg.evaluate(() => window.__panel()._state.compact.rooms.map((r) => [(r.variables || {}).photo_weather, (r.variables || {}).photo_weather_room]));

  await setAll(null);
  let B = await block();
  await check('Studio ' + lang + ': three choices, "' + W.all + '" by default',
    B && B.opts.join('|') === [W.off, W.home, W.all].join('|') && B.on === W.all && B.switches === 0, B);

  await setAll(false);
  B = await block();
  await check('Studio ' + lang + ': an old stored false shows as "' + W.off + '"', B && B.on === W.off, B);
  let S = await stored();
  await check('Studio ' + lang + ': showing it rewrites nothing (still false)', S.every((x) => x[0] === false), S);

  await setAll(null);
  await block();
  await pg.evaluate((label) => { const blk = window.__panel().shadowRoot.querySelector('#pane .cn-block[data-pkey="nb-photowx"]');
    [...blk.querySelectorAll('.seg .segopt')].find((b) => b.textContent.trim() === label).click(); }, W.home);
  await pg.waitForTimeout(500);
  S = await stored();
  await check('Studio ' + lang + ': "' + W.home + '" lands on every room of the draft', S.length > 1 && S.every((x) => x[0] === 'home' && x[1] === undefined), S);

  // The room's own switch under Appearance.
  const room = (home) => pg.evaluate(async (home) => {
    const p = window.__panel(), rooms = p._state.compact.rooms;
    const hi = Math.max(0, rooms.findIndex((r) => r.path === 'home'));
    p._room = home ? hi : rooms.findIndex((r, i) => i !== hi);
    p._renderTabs();
    if (p._folded && p._folded.has('Appearance')) p._folded.delete('Appearance');
    p._bOpen = true; p._select({ group: 'rooms', key: 'Appearance', label: 'Appearance' });
    await new Promise((r) => setTimeout(r, 900));
    const row = p.shadowRoot.querySelector('#pane .row[data-key="photo_weather_room"]');
    if (!row) return null;
    const sw = row.querySelector('[role="switch"]'), hint = row.nextElementSibling;
    return { label: row.querySelector('label').textContent.trim(), on: sw.getAttribute('aria-checked') === 'true', disabled: !!sw.disabled,
      hint: hint && hint.classList.contains('hint') ? hint.textContent : (row.querySelector('.hint') || {}).textContent || '',
      own: (rooms[p._room].variables || {}).photo_weather_room };
  }, home);
  const tap = () => pg.evaluate(async () => { const p = window.__panel();
    p.shadowRoot.querySelector('#pane .row[data-key="photo_weather_room"] [role="switch"]').click();
    await new Promise((r) => setTimeout(r, 400)); });

  let H = await room(true);
  await check('Studio ' + lang + ': Home has "' + W.room + '", on with "' + W.home + '"', H && H.label === W.room && H.on && !H.disabled && H.own === undefined, H);
  let Rm = await room(false);
  await check('Studio ' + lang + ': a room shows it off with "' + W.home + '"', Rm && !Rm.on && !Rm.disabled && Rm.own === undefined, Rm);
  await tap();
  Rm = await room(false);
  S = await stored();
  await check('Studio ' + lang + ': a tap switches this room on, only this room', Rm && Rm.on && Rm.own === 'on' && S.filter((x) => x[1] !== undefined).length === 1, { Rm, S });
  await tap();
  Rm = await room(false);
  await check('Studio ' + lang + ': a second tap follows the dashboard again (nothing stored)', Rm && !Rm.on && Rm.own === undefined, Rm);

  await setAll('off');
  Rm = await room(false);
  await check('Studio ' + lang + ': with "' + W.off + '" the room switch is locked and says where to turn it on', Rm && !Rm.on && Rm.disabled && W.locked.test(Rm.hint), Rm);

  await setAll(null);
  Rm = await room(false);
  await check('Studio ' + lang + ': everywhere → the room shows it on', Rm && Rm.on && !Rm.disabled, Rm);
  await tap();
  Rm = await room(false);
  await check('Studio ' + lang + ': a tap switches this room off', Rm && !Rm.on && Rm.own === 'off', Rm);
  await o.browser.close().catch(() => {});
}

// Nothing reached HA: the stored dashboard is as it was.
{
  const c = await ws();
  const now = await c.cmd({ type: 'lovelace/config', url_path: dash.url });
  c.close();
  await check('nothing stored: the dashboard in HA is unchanged', JSON.stringify(now) === JSON.stringify(dash.config));
}

await finish();
