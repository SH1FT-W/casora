// @zustand: arbeit
// @parallel: ui
// @deckt: custom_components/casora/scripts/local/18-ziele.js#Z.sec custom_components/casora/scripts/casora-core.js#ringFor,deviceHue,_paintSoft,TONE dashboards/casora/button_card_templates.json#casora_badge_security,casora_badge_contact_group
// Issue #377: a binary sensor's popup coloured its whole history by the CURRENT state. Opened from its security slot
// badge, the popup accent is the badge's colour (security level of the state right now: open = orange/red, closed =
// green, presence while away = red), and the timeline dots and the band of every past entry took that accent – the same
// past opening turned orange or green depending on the state now, next to an always green stage ring. The slot badge
// of a presence sensor also wore a door glyph.
// Expected (owner 11.12.2026, variant C): each entry in the fixed colour of its kind, from its own state – window/door
// open orange, smoke/gas/water red, motion/presence the neutral teal; the stage ring in the same colour while active;
// a presence or motion slot badge with its own glyph.
// Here: the same 24 h history (an activation 3 h ago) for a window, a presence sensor (nobody home, so its badge is red)
// and a smoke detector, each once active now and once idle now, all opened through the room's security slot badge.
import { open, casoraDashboard, dashboard, check, need, finish, fakeStates, shot } from './lib.mjs';

const dash = await casoraDashboard();
await need('ein Casora-Dashboard', dash);
const { page } = await open({ width: 1280, height: 860, dark: true, theme: 'Casora' });
const NOW = Date.now(), H = 3600000, iso = (t) => new Date(t).toISOString();
let target = null, nowOn = false;
// HA's history: idle, active from -3 h to -2.5 h, then active again 4 min ago only when the sensor is active now.
await page.route('**/api/history/period/**', (route) => {
  const u = new URL(route.request().url());
  if (!target || (u.searchParams.get('filter_entity_id') || '') !== target) return route.continue();
  const start = decodeURIComponent(u.pathname.split('/history/period/')[1] || '');
  const rows = [['off', start], ['on', iso(NOW - 3 * H)], ['off', iso(NOW - 2.5 * H)]].concat(nowOn ? [['on', iso(NOW - 4 * 60000)]] : []);
  route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify([rows.map(([s, t]) => ({ entity_id: target, state: s, attributes: {}, last_changed: t, last_updated: t }))]) });
});

// A room whose security badge has a window/door slot (casora_badge_security on a contact binary_sensor).
const findSlot = (slotId) => page.evaluate((slotId) => {
  const st = document.querySelector('home-assistant').hass.states;
  const vis = (b) => b.getBoundingClientRect().width > 0;
  const tpl = (b) => [].concat((b._config || {}).template || []).join(' ');
  const slots = window.__pierce('button-card').filter((b) => b._config && /\bcasora_badge_security\b/.test(tpl(b)) && /^binary_sensor\./.test(b._config.entity || '')
    && (slotId ? b._config.entity === slotId : /^(window|door)$/.test(((st[b._config.entity] || {}).attributes || {}).device_class || '')));
  const slot = slots.find(vis) || slots[0];
  const group = window.__pierce('button-card').find((b) => b._config && /\bcasora_badge_security_group\b/.test(tpl(b)) && vis(b));
  const c = (b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  return slot ? { id: slot._config.entity, at: vis(slot) ? c(slot) : null, group: group ? c(group) : null } : null;
}, slotId || null);
const views = (dash.config.views || []).map((v) => v.path).filter(Boolean);
views.sort((a, b) => (b === 'schlafzimmer') - (a === 'schlafzimmer'));
let view = null, slot = null;
for (const v of views) {
  await dashboard(page, dash.url + '/' + v, 2);
  slot = await findSlot();
  if (slot) { view = v; break; }
}
await need('Sicherheits-Badge mit Fenster/Tür als Gerät', slot, views);
const pick = await page.evaluate(() => {
  const st = document.querySelector('home-assistant').hass.states, ids = Object.keys(st);
  const dc = (i) => (st[i].attributes || {}).device_class;
  return { presence: ids.find((i) => /^binary_sensor\./.test(i) && dc(i) === 'occupancy'), smoke: ids.find((i) => /^binary_sensor\./.test(i) && dc(i) === 'smoke'),
    persons: ids.filter((i) => /^person\./.test(i)) };
});
await need('Belegungs- und Rauchmelder im Testhaus', pick.presence && pick.smoke, pick);

// Opens entity's popup through the slot badge (another entity in that slot only in memory, as a user's „Device n“).
const openAndRead = async (entity, on, away) => {
  target = entity; nowOn = on;
  await page.evaluate(() => window.casoraPopup && window.casoraPopup.close());
  await dashboard(page, dash.url + '/' + view, 2);
  const fk = { [entity]: { state: on ? 'on' : 'off', last_changed: iso(on ? NOW - 4 * 60000 : NOW - 2.5 * H) } };
  for (const p of pick.persons) fk[p] = { state: away ? 'not_home' : 'home' };
  await fakeStates(page, fk, { sticky: true });
  await page.waitForTimeout(600);
  let s = await findSlot(slot.id);
  if (s && !s.at && s.group) { await page.mouse.click(s.group.x, s.group.y); await page.waitForTimeout(1200); }
  if (entity !== slot.id) {
    await page.evaluate(([from, to]) => window.__pierce('button-card').filter((b) => b._config && b._config.entity === from).forEach((b) => {
      const c = JSON.parse(JSON.stringify(b._config)); c.entity = to; b.setConfig(c); b.hass = document.querySelector('home-assistant').hass;
    }), [slot.id, entity]);
    await page.waitForTimeout(1000);
  }
  s = await findSlot(entity);
  if (!s || !s.at) return null;
  // The slot badge's glyph (mask of #img-cell::before) and colour.
  const badge = await page.evaluate((id) => {
    const b = window.__pierce('button-card').find((x) => x._config && x._config.entity === id && x.getBoundingClientRect().width > 0);
    const cell = b && b.shadowRoot && b.shadowRoot.querySelector('#img-cell');
    const cs = cell && getComputedStyle(cell, '::before');
    const m = cs ? String(cs.maskImage || cs.webkitMaskImage || '') : '';
    const has = (n) => { const u = window.casoraIconUrl ? String(window.casoraIconUrl(n)) : ''; return !!u && m.indexOf(u) >= 0; };
    return cs ? { person: has('person'), motion: has('motion'), door: has('door-open') || has('door-closed'), color: cs.backgroundColor } : null;
  }, entity);
  await page.mouse.click(s.at.x, s.at.y);
  // The timeline is drawn once the history has come in.
  await page.waitForFunction(() => {
    const el = window.casoraPopup && window.casoraPopup.element;
    return el && window.__pierce('.cz-dot.on', el.shadowRoot || el).length > 0 && window.__pierce('.cz-band i', el.shadowRoot || el).length > 0;
  }, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const el = window.casoraPopup && window.casoraPopup.element;
    if (!el) return null;
    const root = el.shadowRoot || el;
    const dots = window.__pierce('.cz-dot.on', root), band = window.__pierce('.cz-band i', root);
    const bg = (n) => (n ? getComputedStyle(n).backgroundColor : null);
    // The colours of the kinds, resolved where the popup's tokens live.
    const probe = (v) => { const d = document.createElement('div'); d.style.background = v; (dots[0] || el).parentElement.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; };
    const stage = window.__pierce('.hui-stage', root)[0];
    const strokes = stage ? [...new Set(window.__pierce('path, circle', stage).map((p) => getComputedStyle(p).stroke).filter((x) => x && x !== 'none'))] : [];
    // The oldest active entry is the activation 3 h ago in both cases; the band's first span is the same one.
    return { dot: bg(dots[dots.length - 1]), band: bg(band[0]), strokes, accent: getComputedStyle(el).getPropertyValue('--casora-popup-accent').trim(),
      teal: probe('var(--casora-color-teal, #4E9E95)'), orange: probe('var(--casora-color-orange, #FF9F0A)'), red: probe('var(--casora-color-red, #FF453A)') };
  });
  return r && { ...r, badge };
};

const CASES = [['Fenster', () => slot.id, 'orange', false], ['Belegung (niemand zu Hause)', () => pick.presence, 'teal', true], ['Rauchmelder', () => pick.smoke, 'red', false]];
for (const [name, ent, want, away] of CASES) {
  const a = await openAndRead(ent(), true, away);
  if (a) await shot(name + ' aktiv');
  const i = await openAndRead(ent(), false, away);
  await check(name + ': Popup offen (jetzt aktiv / jetzt inaktiv)', !!(a && a.dot && i && i.dot), { a, i });
  if (!a || !i) continue;
  await check(name + ': Verlaufspunkt von vor 3 Std. gleich, egal welcher Zustand jetzt', a.dot === i.dot, { jetztAktiv: a.dot, jetztInaktiv: i.dot });
  await check(name + ': Band-Abschnitt von vor 3 Std. gleich, egal welcher Zustand jetzt', a.band === i.band, { jetztAktiv: a.band, jetztInaktiv: i.band });
  await check(name + ': Verlauf in der Farbe der Art (' + want + ')', a.dot === a[want] && a.band === a[want], { dot: a.dot, band: a.band, soll: a[want], akzent: a.accent });
  await check(name + ': Halbkreis in derselben Farbe wie der Verlauf, solange aktiv', a.strokes.includes(a.dot), { halbkreis: a.strokes, punkt: a.dot });
  if (name.startsWith('Belegung')) {
    await check(name + ': Badge zeigt ein Personen-Symbol, keine Tür', !!(a.badge && a.badge.person && !a.badge.door), a.badge);
  }
}
await finish();
