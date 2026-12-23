// @zustand: arbeit
// @parallel: allein
// @deckt: custom_components/casora/scripts/local/46-screensaver.js#presenceOn,presenceOff,presenceMode,nearEntity,_wakeSync,wakeNow,show custom_components/casora/panel/casora-panel.js#casora_screensaver_presence,casora_screensaver_near
// „When someone is in the room: Show the screensaver“ (owner, 20.12.2026): the room sensor brings the screensaver
// (not the dashboard), the near sensor shows Home, nobody in the room makes the display black; a touch ends it.
// Studio: both fields appear only once a room sensor is picked, „Wake when someone comes close“ only in that mode.
import { ws, tokens } from '../ws.mjs';
import { open, usePage, studio, studioDashboard, dashboard, check, need, finish, atFinish, BASE } from './lib.mjs';

const dash = await studioDashboard();
await need('Dashboard fürs Studio', dash);
const ROOM = 'binary_sensor.qa_room_presence', NEAR = 'binary_sensor.qa_tablet_camera_motion';
const { access_token: TK } = await tokens();
const set = (id, state) => fetch(BASE + '/api/states/' + id, { method: 'POST', headers: { Authorization: 'Bearer ' + TK, 'Content-Type': 'application/json' },
  body: JSON.stringify({ state, attributes: { friendly_name: id.split('.')[1], device_class: id === ROOM ? 'occupancy' : 'motion' } }) });
const drop = (id) => fetch(BASE + '/api/states/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + TK } });
await set(ROOM, 'off');
await set(NEAR, 'off');
const c = await ws();
const before = await c.cmd({ type: 'lovelace/config', url_path: dash });
atFinish(async () => { await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: before }); c.close(); await drop(ROOM); await drop(NEAR); });
await need('Dashboard mit zwei Ansichten', (before.views || []).length >= 2);

const o = await open({ width: 1440, height: 900, dark: false });
const page = o.page;
usePage(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await dashboard(page, dash);
await studio(page, dash);
const P = (src, a) => page.evaluate(([src, a]) => new Function('p', 'arg', 'return (async () => {' + src + '})()')(window.__panel(), a), [src, a]);
const wait = (ms) => page.waitForTimeout(ms);
const rows = () => P(`const r = p.shadowRoot; return { mode: !!r.querySelector('[data-key="casora_screensaver_presence"]'), near: !!r.querySelector('[data-key="casora_screensaver_near"]') };`);

await P(`for (const r of p._state.compact.rooms) { r.variables.casora_screensaver = '5'; delete r.variables.casora_screensaver_wake; delete r.variables.casora_screensaver_presence; }`);
await P(`p._csShow('n-saver')`);
await wait(2000);
const none = await rows();
await check('Studio: ohne Raum-Sensor keine der beiden Wahlen', !none.mode && !none.near, JSON.stringify(none));
await P(`for (const r of p._state.compact.rooms) r.variables.casora_screensaver_wake = arg; p._csShow('n-saver')`, ROOM);
await wait(1500);
const some = await rows();
await check('Studio: mit Raum-Sensor die Wahl „Wenn jemand im Raum ist“, Näherkommen noch nicht', some.mode && !some.near, JSON.stringify(some));
await P(`for (const r of p._state.compact.rooms) r.variables.casora_screensaver_presence = 'saver'; p._csShow('n-saver')`);
await wait(1500);
const all = await rows();
await check('Studio: „Bildschirmschoner zeigen“ bringt „Aufwecken beim Näherkommen“', all.mode && all.near, JSON.stringify(all));
await P('if (p._csDirty() || p._isDirty()) await p._csDiscardAll();').catch(() => {});
const mid = await c.cmd({ type: 'lovelace/config', url_path: dash });
await check('nichts gespeichert', JSON.stringify(mid) === JSON.stringify(before));

const cfg = JSON.parse(JSON.stringify(before));
for (const v of cfg.views || []) {
  const h = (v.cards || [])[0];
  if (h && h.variables) Object.assign(h.variables, { casora_screensaver: '5', casora_screensaver_kind: 'wort', casora_screensaver_wake: ROOM,
    casora_screensaver_presence: 'saver', casora_screensaver_near: NEAR, casora_screensaver_wake_screen: false });
}
await c.cmd({ type: 'lovelace/config/save', url_path: dash, config: cfg });
const second = cfg.views[1].path || '1';
const homePath = '/' + dash + '/' + ((cfg.views.find((v) => v.path === 'home') || cfg.views[0]).path || '0');
await dashboard(page, dash + '/' + second + '?casora_saver=1');
await wait(6000); // the five-second loop subscribes
// The hour decides what coming close does (S.wakePhase): the test sets it, or it would be red in a gate that runs at night.
const real = await page.evaluate(() => { const S = window._casoraSaver; return { day: S.wakePhase(13), night: S.wakePhase(2) }; });
const phase = (p) => page.evaluate((v) => { window._casoraSaver.wakePhase = () => v; }, p);
await phase(real.day);
const look = () => page.evaluate(() => { const l = document.querySelector('.cs-sv-layer'); return { shown: window._casoraSaver.shown(), dark: !!(l && l._dark), path: location.pathname }; });

// Someone comes into the room while the screensaver shows: it stays (no jump to Home).
await page.evaluate(() => window._casoraSaver.start());
await wait(800);
await set(ROOM, 'on');
await wait(2500);
const inRoom = await look();
await check('im Raum: Bildschirmschoner bleibt, kein Dashboard', inRoom.shown && !inRoom.dark && inRoom.path !== homePath, JSON.stringify(inRoom));
// Close to the tablet: Home.
await set(NEAR, 'on');
await wait(2500);
const near = await look();
await check('Näherkommen: Schoner aus, Zuhause', !near.shown && near.path === homePath, JSON.stringify(near) + ' ' + homePath);
await set(NEAR, 'off');
// Nobody in the room while the screensaver shows: black.
await page.evaluate(() => window._casoraSaver.start());
await wait(800);
await set(ROOM, 'off');
await wait(2500);
const empty = await look();
await check('niemand im Raum: Display schwarz', empty.shown && empty.dark, JSON.stringify(empty));
// Back in the room: the screensaver again, not black (after the 30 s a flickering sensor is ignored, S.WAKE_GAP).
await wait(31000);
await set(ROOM, 'on');
await wait(2500);
const back = await look();
await check('wieder im Raum: Bildschirmschoner statt Schwarz', back.shown && !back.dark, JSON.stringify(back));
await set(ROOM, 'off');
await wait(2500);
await page.mouse.click(400, 300);
await wait(1800);
await check('Berührung beendet das schwarze Display', !(await page.evaluate(() => window._casoraSaver.shown())));
// At night coming close shows the calm night clock and does not go to Home.
await dashboard(page, dash + '/' + second + '?casora_saver=1');
await wait(6000);
await phase(real.night);
await page.evaluate(() => window._casoraSaver.start());
await wait(800);
await set(NEAR, 'on');
await wait(2500);
const late = { ...await look(), night: await page.evaluate(() => !!(document.querySelector('.cs-sv-layer') || {})._night) };
await check('nachts Näherkommen: ruhige Nachtuhr, kein Zuhause', real.night === 'night' && late.shown && late.night && late.path !== homePath, JSON.stringify(late));
await check('keine Seitenfehler', errors.length === 0, errors.join(' | '));
await finish();
