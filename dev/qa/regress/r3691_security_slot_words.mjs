// @zustand: arbeit
// @deckt: custom_components/casora/scripts/casora-core.js#casoraSecSlotWord custom_components/casora/panel/casora-panel.js#_miniModel
// #369: "Separate security badges" – each "Device n" slot is its own badge. Reported: an occupancy sensor (on) read
// „Erkannt“ on the dashboard but „Geöffnet“ in the Studio preview, a tamper sensor (off) „Geschlossen“ in both (a
// tamper sensor is no door). Expected: every binary sensor slot speaks by its device class, the same word on the
// dashboard and in the Studio preview – occupancy on „Erkannt“, tamper off „OK“, vibration on „Erkannt“. Slot 1 and 4
// are drawn by casora_badge_security, slot 2 by casora_badge_contact_group, so both templates are covered.
// A room of the test dashboard gets the three slots (saved, restored at the end); the tamper and vibration classes
// are only faked in the browser (no such sensors in the test house). Pictures: CASORA_I369_BILDER=<folder>.
import fs from 'node:fs';
import { open, usePage, studio, casoraDashboard, dashboard, cards, fakeStates, stable, check, need, finish, atFinish } from './lib.mjs';
import { ws } from '../ws.mjs';

const BILDER = process.env.CASORA_I369_BILDER || '';
if (BILDER) fs.mkdirSync(BILDER, { recursive: true });

const c = await ws();
const S = await c.cmd({ type: 'get_states' });
const live = (s) => s && !['unavailable', 'unknown', ''].includes(String(s.state));
const bin = (dc) => S.filter((s) => s.entity_id.startsWith('binary_sensor.') && live(s) && (s.attributes || {}).device_class === dc)
  .map((s) => s.entity_id).sort();
const occ = bin('occupancy')[0];
const [tamper, vibration] = bin('problem');
await need('an occupancy sensor and two problem sensors in the house', occ && tamper && vibration, { occ, tamper, vibration });

const dash = await casoraDashboard((d) => (d.config.views || []).length > 1);
await need('Casora dashboard', dash);
const d0 = await c.cmd({ type: 'lovelace/config', url_path: dash.url });
const d = JSON.parse(JSON.stringify(d0));
const view = d.views.slice(1).find((v) => {
  const c0 = (v.cards || [])[0];
  const V = (c0 && c0.variables) || {};
  return c0 && [].concat(c0.template || []).includes('casora_room') && v.path
    && ![1, 2, 3, 4, 5, 6, 7, 8].some((i) => V['security_entity_' + i]) && !(V.security_locks || []).length && !(V.security_cameras || []).length;
});
await need('a room without security entries', view);
Object.assign(view.cards[0].variables, {
  show_security: true, show_security_inline: true,
  security_entity_1: occ, security_entity_2: tamper, security_entity_4: vibration,
});
const save = async (cfg) => { const k = await ws(); await k.cmd({ type: 'lovelace/config/save', url_path: dash.url, config: cfg }); k.close(); };
await save(d);
c.close();
let restored = false;
atFinish(async () => { if (!restored) { restored = true; await save(d0); } });

const FAKE = {
  [occ]: { state: 'on', attributes: { friendly_name: 'QA Occupancy' } },
  [tamper]: { state: 'off', attributes: { device_class: 'tamper', friendly_name: 'QA Manipulation' } },
  [vibration]: { state: 'on', attributes: { device_class: 'vibration', friendly_name: 'QA Vibration' } },
};
const WANT = { 'QA Occupancy': 'Erkannt', 'QA Manipulation': 'OK', 'QA Vibration': 'Erkannt' };

// ── Dashboard ──
const { page } = await open({ width: 1440, height: 900, dark: true });
usePage(page);
await dashboard(page, dash.url + '/' + view.path, 3);
await fakeStates(page, FAKE, { sticky: true });
const dashWords = await stable(page, () => {
  const out = {};
  window.__pierce('button-card').forEach((b) => {
    const t = [].concat((b._config || {}).template || []);
    if (!t.includes('casora_badge_security') && !t.includes('casora_badge_contact_group')) return;
    if (!b.getBoundingClientRect().width) return;
    const title = b.shadowRoot && b.shadowRoot.querySelector('.badge-title');
    const sub = b.shadowRoot && b.shadowRoot.querySelector('.badge-sub');
    if (title && sub && /^QA /.test(title.textContent.trim())) out[title.textContent.trim()] = sub.textContent.replace(/\s+/g, ' ').trim();
  });
  return out;
}, null, { max: 15000, until: (o) => Object.keys(o).length >= 3 });
console.log('  info   dashboard', JSON.stringify(dashWords));
for (const [name, want] of Object.entries(WANT)) {
  await check(`Dashboard: ${name} says „${want}“`, dashWords && dashWords[name] === want, dashWords);
}
await check('Dashboard: the tamper sensor is no door (no Geschlossen/Geöffnet)', !/Geschlossen|Geöffnet/.test((dashWords || {})['QA Manipulation'] || ''), dashWords);
if (BILDER) {
  const all = (await cards(page)).filter((x) => /^QA /.test(x.text) && x.t.some((t) => /casora_badge_(security|contact_group)/.test(t)));
  if (all.length) {
    const x0 = Math.min(...all.map((x) => x.x)) - 220, y0 = Math.min(...all.map((x) => x.y)) - 80;
    await page.screenshot({ path: BILDER + '/dashboard-badges.png', clip: { x: Math.max(0, x0), y: Math.max(0, y0), width: 1100, height: 220 } });
  }
}

// ── Studio preview ──
await studio(page, dash.url);
// A draft left by an earlier run asks to be restored first: discard it, it would cover the preview.
await page.evaluate(() => {
  const b = window.__pierce('button').find((x) => /^(Verwerfen|Discard)$/.test(x.textContent.trim()) && x.getBoundingClientRect().width);
  if (b) b.click();
});
await page.waitForTimeout(600);
await fakeStates(page, FAKE, { sticky: true });
const studioWords = await stable(page, async (path) => {
  const p = window.__panel();
  const i = p._state.compact.rooms.findIndex((r) => r.path === path);
  if (i < 0) return null;
  if (p._room !== i) { p._room = i; if (p._renderTabs) p._renderTabs(); p._renderForm(); }
  if (p._syncPreview) p._syncPreview();
  const out = {};
  p.shadowRoot.querySelectorAll('.card.map .pbadge[data-mk^="b:security:"]').forEach((el) => {
    const l = el.querySelector('.plabel'), t = el.querySelector('.ptext');
    if (l && t && /^QA /.test(l.textContent.trim())) out[l.textContent.trim()] = t.textContent.trim();
  });
  return out;
}, view.path, { max: 15000, until: (o) => Object.keys(o).length >= 3 });
console.log('  info   studio', JSON.stringify(studioWords));
for (const [name, want] of Object.entries(WANT)) {
  await check(`Studio preview: ${name} says „${want}“ (as the dashboard)`, studioWords && studioWords[name] === want
    && studioWords[name] === (dashWords || {})[name], { studioWords, dashWords });
}
if (BILDER) await page.screenshot({ path: BILDER + '/studio-preview.png' });
await finish();
