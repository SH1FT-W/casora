// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/54-kuechen-timer.js, custom_components/casora/scripts/casora-core.js#configureFrom
// Kitchen timer (tile casora_kitchen_timer, 08.12.2026): two real timer helpers in the test HA („Nudeln“, „Eier“, made here
// and removed at the end). On copies of the Casora dashboards (qa-kt, qa-kt-mobile) the tile stands behind a house tile.
// Expected on desktop and phone (light + dark, theme Casora):
//   - nothing runs: tile „Bereit“, not highlighted; popup: S2 dial for a new timer with − / +, 5 / 10 / 15 Min., „Starten“
//   - both run: the one ending first („Eier“) is the tile's name, its countdown ticks, „+1“ for the other; popup: S4 dial
//     with the countdown, „+1 Min.“ / „+5 Min.“ / „Stopp“ / „Pause“, the timers as a list on the right
//   - the popup's title is always „Küchen-Timer“ (the timer's name stands in the dial)
//   - turning the ring of the new timer's dial sets the duration (no service, no timer starts)
//   - the screensaver (desktop as wall tablet) carries a plate with the countdown on top
//   - „Eier“ finishes: the screensaver ends, the finished popup opens by itself, a tone plays (after a touch on the
//     page); tile „Fertig“, the symbol green and pulsing; the bell has „Eier ist fertig“
//   - „OK“ in the popup clears „Fertig“ here and on another device (a second browser, own localStorage)
//   - Studio › Settings › Bell & messages has the switch „Kitchen timer: signal tone“, on
// Pictures: CASORA_KT_BILDER=<folder>.
import fs from 'node:fs';
import { open, casoraDashboards, dashboard, studio, check, need, finish, atFinish, stable } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.CASORA_KT_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });

const ANCHOR = ['casora_recipe', 'casora_battery'];
const tplOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? [].concat(x.template || []) : []);
const has = (d) => (d.config.views || []).some((v) => ANCHOR.some((a) => JSON.stringify(v).includes('"' + a + '"')));
const all = await casoraDashboards();
const desk = all.find((d) => !d.mobile && has(d));
const phone = all.find((d) => d.mobile && has(d));
await need('Dashboards mit Rezept- oder Batterien-Kachel', desk && phone, all.map((d) => d.url));

const withTile = (cfg) => {
  const c = JSON.parse(JSON.stringify(cfg));
  let done = false, view = null;
  (function walk(x, vi) {
    if (done || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length && !done; i++) {
        if (tplOf(x[i]).some((t) => ANCHOR.includes(t))) {
          x.splice(i + 1, 0, { type: 'custom:button-card', template: 'casora_kitchen_timer', variables: { icon: 'kitchen-timer' } });
          done = true; view = vi;
          return;
        }
        walk(x[i], vi);
      }
      return;
    }
    Object.keys(x).forEach((k) => walk(x[k], vi));
  })(c.views, null);
  c.views.forEach((v, i) => { if (view === null && JSON.stringify(v).includes('casora_kitchen_timer')) view = v.path || i; });
  return { config: c, view };
};

const c = await ws();
const made = [], timers = [];
const save = async (url, cfg, title) => {
  const list = await c.cmd({ type: 'lovelace/dashboards/list' });
  if (!list.some((d) => d.url_path === url)) {
    await c.cmd({ type: 'lovelace/dashboards/create', url_path: url, title, mode: 'storage', show_in_sidebar: false, require_admin: false });
  }
  await c.cmd({ type: 'lovelace/config/save', url_path: url, config: cfg });
  made.push(url);
};
const D = withTile(desk.config), M = withTile(phone.config);
await need('Küchen-Timer-Kachel eingesetzt', D.view !== null && M.view !== null);
await save('qa-kt', D.config, 'QA Küchen-Timer');
await save('qa-kt-mobile', M.config, 'QA Küchen-Timer Handy');
// Two timer helpers (invented names); old ones of an earlier run go first.
for (const t of await c.cmd({ type: 'timer/list' })) if (['Nudeln', 'Eier'].includes(t.name)) await c.cmd({ type: 'timer/delete', timer_id: t.id });
for (const [name, dur] of [['Nudeln', '00:10:00'], ['Eier', '00:07:00']]) {
  const t = await c.cmd({ type: 'timer/create', name, duration: dur, restore: true });
  timers.push(t.id);
}
const NUDELN = 'timer.nudeln', EIER = 'timer.eier';
atFinish(async () => {
  const c2 = await ws();
  const list = await c2.cmd({ type: 'lovelace/dashboards/list' });
  for (const u of made) { const d = list.find((x) => x.url_path === u); if (d) await c2.cmd({ type: 'lovelace/dashboards/delete', dashboard_id: d.id }); }
  for (const id of timers) await c2.cmd({ type: 'timer/delete', timer_id: id }).catch(() => {});
  c2.close();
});
const svc = (service, entity_id, data) => c.cmd({ type: 'call_service', domain: 'timer', service, service_data: { entity_id, ...(data || {}) } });
// Back to nothing running and nothing finished (a cancel leaves last_transition „cancelled“).
const reset = async () => {
  for (const id of [NUDELN, EIER]) { await svc('start', id); await svc('cancel', id); }
};
const run = async () => { await svc('start', NUDELN, { duration: '00:12:00' }); await svc('start', EIER, { duration: '00:04:30' }); };

const TILE = () => {
  const b = window.__pierce('button-card').find((x) => [].concat((x._config || {}).template || []).includes('casora_kitchen_timer')
    && x.getBoundingClientRect().width > 20);
  if (!b) return null;
  b.scrollIntoView({ block: 'center', inline: 'center' });
  const sr = b.shadowRoot, r = b.getBoundingClientRect();
  const st = sr.querySelector('#state'), nm = sr.querySelector('#name'), cell = sr.querySelector('#img-cell');
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, box: { l: r.left, t: r.top, w: r.width, h: r.height },
    name: nm ? nm.textContent.trim() : '', state: st ? st.textContent.replace(/\s+/g, ' ').trim() : '',
    anim: cell ? getComputedStyle(cell).animationName : '',
    green: /green/.test(sr.querySelector('ha-card').style.getPropertyValue('--casora-icon-fallback-color') + getComputedStyle(sr.querySelector('ha-card')).getPropertyValue('--casora-icon-fallback-color')),
    active: getComputedStyle(sr.querySelector('ha-card')).getPropertyValue('--casora-active-overlay-opacity').trim() === '1' };
};

const VIEWS = [
  ['Desktop hell', { width: 1440, height: 1000, scale: 1, dark: false }, 'qa-kt', D.view, false],
  ['Desktop dunkel', { width: 1440, height: 1000, scale: 1, dark: true }, 'qa-kt', D.view, false],
  ['Handy hell', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: false }, 'qa-kt-mobile', M.view, true],
  ['Handy dunkel', { width: 393, height: 852, mobile: true, safari: true, scale: 2, dark: true }, 'qa-kt-mobile', M.view, true],
];
for (const [tag, o, url, view, mobile] of VIEWS) {
  await reset();
  const { page } = await open({ ...o, theme: 'Casora' });
  await dashboard(page, url + '/' + view, 3);
  const file = (n) => BILDER + '/' + tag.toLowerCase().replace(/\s+/g, '-') + '-' + n + '.png';
  const tileShot = async (n) => {
    if (!BILDER) return;
    const t = await page.evaluate(TILE);
    if (t) await page.screenshot({ path: file(n), clip: { x: Math.max(0, t.box.l - 16), y: Math.max(0, t.box.t - 16), width: t.box.w + 32, height: t.box.h + 32 } });
  };
  const offen = () => page.evaluate(() => !!(window.casoraPopup && window.casoraPopup.surface)).catch(() => false);
  const openPopup = async () => {
    for (let t = 0; t < 4 && !(await offen()); t++) {
      const at = await page.evaluate(TILE);
      if (mobile) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      for (let w = 0; w < 24 && !(await offen()); w++) await page.waitForTimeout(250);
    }
    await need(tag + ': Popup geöffnet', await offen());
    await page.waitForTimeout(1200);
  };
  const closePopup = async () => {
    await page.keyboard.press('Escape');
    for (let w = 0; w < 20 && (await offen()); w++) await page.waitForTimeout(200);
  };
  // Runs in the browser (stable() evaluates it there).
  const STAGE = () => {
    const el = window.__pierce('.hui-dl').find((n) => n.getBoundingClientRect().height > 0);
    if (!el) return '';
    // Moons carry their words as aria-labels; the text of the dial plus those.
    const moons = Array.from(el.querySelectorAll('[aria-label]')).map((n) => n.getAttribute('aria-label'));
    const act = el.parentElement ? Array.from(el.parentElement.querySelectorAll('.hui-st-act')).map((n) => n.textContent) : [];
    return (el.textContent + ' ' + moons.join(' ') + ' ' + act.join(' ')).replace(/\s+/g, ' ').trim();
  };
  const stageText = () => page.evaluate(STAGE);
  const title = () => page.evaluate(() => { const e = window.casoraPopup && window.casoraPopup.element; const t = e && e.shadowRoot.querySelector('.header-title'); return t ? t.textContent.trim() : ''; });
  // A point on the dial's ring (420 viewBox, ring radius 150) in page coordinates.
  const ringAt = async (deg) => {
    const b = await page.evaluate(() => { const dl = window.__pierce('.hui-dl').find((n) => n.getBoundingClientRect().width > 0); const r = dl.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
    return { x: b.x + (210 + 150 * Math.cos(deg * Math.PI / 180)) * b.w / 420, y: b.y + (210 + 150 * Math.sin(deg * Math.PI / 180)) * b.w / 420 };
  };
  const minutes = (t) => Number((/(\d+) ?Min\./.exec(t) || [])[1]);

  // ── Nothing runs ──
  let m = await stable(page, TILE);
  await need(tag + ': Küchen-Timer-Kachel gefunden', m);
  await check(tag + ': nichts läuft – „Bereit“, nicht hinterlegt', /Bereit/.test(m.state) && !m.active, m);
  await tileShot('kachel-bereit');
  await openPopup();
  let s = await stable(page, STAGE);
  await check(tag + ': neuer Timer – Dauer, 5/10/15 Min., Starten', /Min\./.test(s) && /5 Min\./.test(s) && /15 Min\./.test(s) && /Starten/.test(s), { s });
  // − / + change the draft without a service.
  const plusTap = await page.evaluate(() => {
    const b = window.__pierce('.hui-st-b[data-kt="step"]').filter((n) => n.getBoundingClientRect().height > 0);
    const p = b[b.length - 1];
    if (!p) return null;
    p.click();
    return true;
  });
  await page.waitForTimeout(600);
  const s2 = await stable(page, STAGE);
  await check(tag + ': + erhöht die Dauer im Popup', plusTap && minutes(s2) === minutes(s) + 1, { s, s2 });
  await check(tag + ': Popup-Titel „Küchen-Timer“', (await title()) === 'Küchen-Timer', await title());
  if (BILDER) await page.screenshot({ path: file('popup-neuer-timer') });
  // Turning the ring (mouse on the desktop): from the knob's side up to the top – about half of 1 … 60 minutes.
  if (!mobile) {
    const a = await ringAt(150), b = await ringAt(270);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    if (BILDER) await page.screenshot({ path: file('popup-rad-drehen') });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const s3 = await stable(page, STAGE);
    const st = await c.cmd({ type: 'get_states' }).then((l) => l.filter((x) => x.entity_id === EIER || x.entity_id === NUDELN).map((x) => x.state));
    await check(tag + ': Ring drehen stellt die Dauer (~30 Min.), kein Timer startet', minutes(s3) >= 25 && minutes(s3) <= 36 && st.every((x) => x === 'idle'), { s3, st });
    if (BILDER) await page.screenshot({ path: file('popup-rad-gedreht') });
  }
  await closePopup();

  // ── Two run ──
  await run();
  m = await stable(page, TILE, undefined, { until: (v) => v && /Eier/.test(v.name) });
  await check(tag + ': läuft – Name des ersten Endes („Eier“), Countdown, +1', /Eier/.test(m.name) && /^4:\d\d/.test(m.state) && /\+1/.test(m.state) && m.active, m);
  const t1 = m.state;
  await page.waitForTimeout(2100);
  m = await page.evaluate(TILE);
  await check(tag + ': Countdown zählt', m.state !== t1, [t1, m.state]);
  await tileShot('kachel-laeuft');
  if (BILDER && !mobile) await page.screenshot({ path: file('dashboard') });
  await openPopup();
  s = await stable(page, STAGE);
  await check(tag + ': Popup – Countdown, +1/+5 Min., Stopp, Pause', /4:\d\d/.test(s) && /\+1 Min\./.test(s) && /\+5 Min\./.test(s) && /Stopp/.test(s) && /Pause/.test(s), s);
  await check(tag + ': Popup-Titel bleibt „Küchen-Timer“, der Name steht im Rad', (await title()) === 'Küchen-Timer' && /Eier/.test(s), await title());
  if (BILDER) await page.screenshot({ path: file('popup-laeuft') });
  await closePopup();

  // ── Screensaver (desktop as a wall tablet) ──
  if (!mobile) {
    // ?casora_saver=1 lets the desktop browser start it like a wall tablet.
    await dashboard(page, url + '/' + view + '?casora_saver=1', 3);
    // A touch on the reloaded page (an empty spot of the hero) – browsers allow the tone only after one.
    await page.mouse.click(1100, 260);
    await page.waitForTimeout(300);
    await page.evaluate(() => window._casoraSaver.start());
    const sv = await stable(page, () => { const p = document.querySelector('.cs-sv-layer .kt-sv'); return p ? p.textContent.replace(/\s+/g, ' ').trim() : null; }, undefined, { max: 8000 });
    await check(tag + ': Bildschirmschoner – Platte mit Countdown', sv && /Eier/.test(sv) && /4:\d\d/.test(sv), sv);
    await page.waitForTimeout(800);
    if (BILDER) await page.screenshot({ path: file('schoner-laeuft') });
  }

  // ── „Eier“ finishes: the screensaver ends, the finished popup opens by itself, a tone ──
  // The page was touched (taps above): the tone may play (browser autoplay rules).
  await svc('finish', EIER);
  const fin = await stable(page, () => {
    const SV = window._casoraSaver, P = window.casoraPopup, K = window._casoraKitchenTimer;
    const dl = window.__pierce('.hui-dl').find((n) => n.getBoundingClientRect().height > 0);
    return { saver: !!(SV && SV.shown()), popup: !!(P && P.surface), text: dl ? dl.textContent.replace(/\s+/g, ' ') : '', last: K._lastFinish || null, err: K._err || null, rounds: K._rounds, known: K._known, eier: (() => { const h = document.querySelector('home-assistant').hass, st = h.states['timer.eier']; const it = st && K.item('timer.eier', st, Date.now(), h); return st && { s: st.state, lt: st.attributes.last_transition, lc: st.last_changed, done: it.done, seen: it.doneAt != null && K.isSeen('timer.eier', it.doneAt), now: Date.now() }; })() };
  }, undefined, { max: 12000, until: (v) => v && v.popup && /Fertig/.test(v.text) });
  await check(tag + ': fertig – Schoner endet, Fertig-Popup öffnet sich von selbst', fin && !fin.saver && fin.popup && /Fertig/.test(fin.text) && /Eier/.test(fin.text), fin);
  await check(tag + ': fertig – kurzer Ton gespielt', fin && fin.last && fin.last.beep === true, fin && fin.last);
  await page.waitForTimeout(800);
  if (BILDER) await page.screenshot({ path: file(mobile ? 'popup-fertig-von-selbst' : 'schoner-endet-popup-fertig') });
  s = await stable(page, STAGE);
  await check(tag + ': Popup fertig – Nochmal, OK', /Fertig/.test(s) && /Nochmal/.test(s) && /OK/.test(s), s);
  await closePopup();
  if (!mobile) await dashboard(page, url + '/' + view, 3);
  m = await stable(page, TILE, undefined, { until: (v) => v && /Fertig/.test(v.state) });
  await check(tag + ': fertig – „Fertig“, Symbol grün und pulsiert', /Eier/.test(m.name) && /Fertig/.test(m.state) && m.anim === 'casora-kt-pulse' && m.green, m);
  await tileShot('kachel-fertig');
  if (BILDER && !mobile) await page.screenshot({ path: file('dashboard-fertig') });
  // The bell lists it.
  const bell = await stable(page, () => (window._casoraNotify && window._casoraNotify.shown || []).map((r) => r.label).filter((l) => /fertig/.test(l)), undefined, { max: 70000, until: (v) => v && v.length > 0 });
  await check(tag + ': Glocke – „Eier ist fertig“', (bell || []).some((l) => /Eier ist fertig/.test(l)), bell);
  if (BILDER && !mobile) {
    await page.evaluate(() => window._casoraNotify.open(window.__pierce('.casora-bell').find((e) => e.getBoundingClientRect().width > 0) || null));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: file('glocke') });
    await page.evaluate(() => window._casoraNotify.close());
  }
  // „OK“ counts on every device: a second browser (own localStorage) sees it too.
  const other = mobile ? null : await open({ width: 1440, height: 1000, scale: 1, dark: o.dark, theme: 'Casora' });
  if (other) {
    await dashboard(other.page, url + '/' + view, 3);
    const mo = await stable(other.page, TILE, undefined, { until: (v) => v && /Fertig/.test(v.state) });
    await check(tag + ': zweites Gerät zeigt „Fertig“', mo && /Fertig/.test(mo.state), mo);
  }
  await openPopup();
  const okAt = await page.evaluate(() => { const b = window.__pierce('[data-kt="ok"]').find((n) => n.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await need(tag + ': „OK“ im Popup', okAt);
  if (mobile) await page.touchscreen.tap(okAt.x, okAt.y); else await page.mouse.click(okAt.x, okAt.y);
  await page.waitForTimeout(800);
  await closePopup();
  m = await stable(page, TILE, undefined, { until: (v) => v && !/Fertig/.test(v.state) });
  await check(tag + ': „OK“ – hier nicht mehr „Fertig“', m && !/Fertig/.test(m.state) && /Nudeln/.test(m.name), m);
  if (other) {
    const mo = await stable(other.page, TILE, undefined, { max: 10000, until: (v) => v && !/Fertig/.test(v.state) });
    await check(tag + ': „OK“ – auch auf dem zweiten Gerät nicht mehr „Fertig“', mo && !/Fertig/.test(mo.state), mo);
    await other.browser.close();
  }
  await page.context().browser().close();
}

// ── Studio: the switch „Kitchen timer: signal tone“ (Bell & messages), on by default ──
{
  const { page } = await open({ width: 1440, height: 1000, scale: 1, dark: false, lang: 'en' });
  await dashboard(page, 'qa-kt/' + D.view, 3);
  await studio(page, 'qa-kt');
  const P = (src) => page.evaluate((src) => new Function('p', 'return (async () => {' + src + '})()')(window.__panel()), src);
  await P(`p._csShow('n-bell')`);
  await page.waitForTimeout(1500);
  const sw = await P(`const row = p.shadowRoot.querySelector('[data-key="notify_timer_sound"]'); if (!row) return null; row.scrollIntoView({ block: 'center' });
    const s = row.querySelector('.sw'); return { on: s ? s.getAttribute('aria-checked') : null, text: row.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) };`);
  await check('Studio: Schalter „Kitchen timer: signal tone“, an', sw && sw.on === 'true' && /Kitchen timer/.test(sw.text), sw);
  await page.waitForTimeout(600);
  if (BILDER) await page.screenshot({ path: BILDER + '/studio-schalter-signalton.png' });
  await page.context().browser().close();
}
c.close();
await finish();
