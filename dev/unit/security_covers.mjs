// #76: covers in "Security". Settings › Home & Devices › Security picks the covers that count (CASORA_SETTINGS.security);
// without any nothing changes. "Evening and night only" (default on) counts them from sunset to sunrise (sun.sun
// below_horizon, always without sun.sun). Open = the blinds tile's rule (window.casoraBlindOpen). Unavailable ones are
// left out of the count; garage doors/gates/doors already count as gates. Home only: the security badge counts them
// (summary icon "Jalousien offen"), the sub-badge "Jalousien · N geöffnet" opens a popup with "Schließen" / "Alle schließen".
//   node dev/unit/security_covers.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#casoraBlindOpen,casoraCoverSummary, custom_components/casora/scripts/local/34-security-covers.js#C.isOpen,C.coverOpen,C.sec
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadCoverRule } from './lib/cover_rule.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

globalThis.window = globalThis;
globalThis.document = { querySelector: () => null, addEventListener: () => {} };
globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
new Function(read('custom_components/casora/scripts/local/00-finder.js'))();
window.casoraIconUrl = (k) => '/i/' + k + '.svg';
const groups = [];
window._casoraUI = {
  esc,
  line: (main, rest, o) => '<div class="hui-line" data-tone="' + esc((o && o.tone) || '') + '">' + esc(main) + (rest || []).map((r) => ' · ' + esc(r)).join('') + '</div>',
  group: (rows, label, act) => { groups.push({ label, rows, act }); return '<div class="g">' + esc(label) + '</div>'; },
  note: (t) => '<div class="note">' + esc(t) + '</div>',
};
window._casoraSoftKit = { secCard: (watch, code) => ({ watch, code }), layout: (o) => ({ o }) };
loadCoverRule(window);
new Function(read('custom_components/casora/scripts/local/34-security-covers.js'))();
const C = window._casoraSecCovers;
assert.ok(C && C.scan && C.popup && C.sec, 'module loaded');
assert.ok(read('custom_components/casora/scripts/casora-local.js').includes("'34-security-covers'"), 'module in MODULES');

const cv = (state, attrs) => ({ state, attributes: Object.assign({ friendly_name: 'X', supported_features: 15 }, attrs || {}) });
const states = {
  'cover.living': cv('open', { friendly_name: 'Wohnzimmer Terrasse', current_position: 100 }),
  'cover.kitchen': cv('open', { friendly_name: 'Küche', current_position: 40 }),
  'cover.bed': cv('closed', { friendly_name: 'Schlafzimmer', current_position: 0 }),
  'cover.office': cv('closed', { friendly_name: 'Büro' }),                     // no position attribute
  'cover.odd': cv('closed', { friendly_name: 'Klemmt', current_position: 5 }), // closed, but not fully: open
  'cover.moving': cv('closing', { friendly_name: 'Flur', current_position: 30 }),
  'cover.gone': cv('unavailable', { friendly_name: 'Bad' }),
  'cover.garage': cv('open', { friendly_name: 'Garage', device_class: 'garage' }),
  'cover.posonly': cv('open', { friendly_name: 'Dachfenster', current_position: 20, supported_features: 4 }),
  'sun.sun': { state: 'below_horizon', attributes: {} },
};
const hass = { states, entities: { 'cover.living': { area_id: 'wz' } }, devices: {}, areas: { wz: { name: 'Wohnzimmer' } } };
const set = (sec) => { window.CASORA_SETTINGS = sec === undefined ? {} : { security: sec }; };

// ── isOpen: not fully closed = open; unavailable = null ──
assert.equal(C.isOpen(states['cover.living']), true);
assert.equal(C.isOpen(states['cover.kitchen']), true, '40 % counts as open');
assert.equal(C.isOpen(states['cover.bed']), false);
assert.equal(C.isOpen(states['cover.office']), false, 'closed without position');
assert.equal(C.isOpen(states['cover.odd']), true, 'closed with position 5 is not fully closed');
assert.equal(C.isOpen(states['cover.moving']), true, 'closing at 30 % is open');
assert.equal(C.isOpen(cv('open', { current_position: 0 })), false, 'a position wins over the state: 0 % is closed');
assert.equal(C.isOpen(cv('opening')), true);
assert.equal(C.isOpen(states['cover.gone']), null);
assert.equal(C.isOpen(cv('unknown')), null);
assert.equal(C.isOpen(undefined), null);

// ── off when nothing is picked: no count, no badge, nothing in the security badge ──
set(undefined);
assert.deepEqual(C.cfg(), { ids: [], night: true, always: false });
let r = C.scan(states, hass);
assert.equal(r.on, false); assert.equal(r.active, false); assert.equal(r.count, 0);
assert.equal(C.count(states, hass, null, { place: 'home' }), 0);
set({ covers: [] });
assert.equal(C.scan(states, hass).count, 0);

// ── picked covers, night window ──
const ALL = ['cover.living', 'cover.kitchen', 'cover.bed', 'cover.office', 'cover.odd', 'cover.moving', 'cover.gone', 'cover.garage', 'cover.posonly', 'cover.missing', 'light.no', 'cover.living'];
set({ covers: ALL });
assert.deepEqual(C.cfg().ids, ALL.filter((x, i) => x.startsWith('cover.') && ALL.indexOf(x) === i), 'covers only, no doubles');
r = C.scan(states, hass);
assert.deepEqual(r.open, ['cover.living', 'cover.kitchen', 'cover.odd', 'cover.moving', 'cover.posonly']);
assert.deepEqual(r.closed, ['cover.bed', 'cover.office']);
assert.deepEqual(r.dead, ['cover.gone', 'cover.missing'], 'unavailable and missing are left out of the count');
assert.ok(!r.ids.includes('cover.garage'), 'garage door counts as gate already');
assert.equal(r.count, 5, 'night: open ones count');
assert.equal(C.isNight(states), true);

const day = Object.assign({}, states, { 'sun.sun': { state: 'above_horizon', attributes: {} } });
assert.equal(C.isNight(day), false);
assert.equal(C.scan(day, hass).count, 0, 'by day nothing counts (evening and night only)');
assert.equal(C.scan(day, hass).active, false);
const noSun = Object.assign({}, states); delete noSun['sun.sun'];
assert.equal(C.isNight(noSun), true, 'without sun.sun: always');
assert.equal(C.scan(noSun, hass).count, 5);
set({ covers: ALL, covers_night: false });
assert.equal(C.scan(day, hass).count, 5, 'switch off: counts all day');

// ── Home only, "Wer sieht das?" ──
set({ covers: ['cover.living', 'cover.bed'] });
assert.equal(C.count(states, hass, null, { place: 'home' }), 1);
assert.equal(C.count(states, hass, null, { place: 'room' }), 0, 'a room badge does not count them');
assert.equal(C.count(states, hass, null, {}, 'home'), 1);
assert.equal(C.count(states, hass, null, {}, undefined), 0, 'phone room page (no card, no place): not Home');
window.casoraOnHomeView = (el) => el === 'HOME_CARD';
assert.equal(C.count(states, hass, null, {}, { x: 1 }), 0);
window.casoraOnHomeView = (el) => !!(el && el.home);
assert.equal(C.count(states, hass, null, {}, { home: true }), 1);
assert.equal(C.show(states, hass, null, {}, { home: true }), true);
assert.equal(C.show(day, hass, null, {}, { home: true }), false, 'no badge by day');
window.casoraSeesEntity = (id) => id !== 'cover.living';
assert.equal(C.count(states, hass, null, { place: 'home' }), 0, 'hidden for this user: not counted');
delete window.casoraSeesEntity;

// ── Summary of the security badge: icon with number, words ──
const sum = window.casoraSecuritySummary;
const base = { triggered: false, disarmed: false, locks: 0, lockDead: 0, doors: 0, windows: 1, doorsTilted: 0, windowsTilted: 0, gates: 0, camDead: 0 };
const s2 = Object.assign({}, base, { covers: 2, insecure: true, problem: false });
assert.equal(sum(s2, { summary: 'detailed' }).text, 'Fenster offen · 2 Jalousien offen');
assert.equal(sum(Object.assign({}, s2, { windows: 0, covers: 1 }), { summary: 'detailed' }).text, 'Jalousie offen');
const short = sum(s2, { summary: 'short' }).html;
assert.ok(short.includes('/i/cover_open.svg') && short.includes('>2</span>'), 'cover icon with its number');

// ── Security group badge: counts covers on Home (all four _sec copies), insecure in the night window ──
const G = T.casora_badge_security_group;
const body = (s) => s.trim().replace(/^\[\[\[/, '').replace(/\]\]\]$/, '');
// #209: one count (window.casoraSecCount, 00-finder.js) for name, icon and colours; it counts the covers.
for (const k of ['extra_styles', 'icon', 'name']) assert.match(G[k], /window\.casoraSecCount\(states, hass, variables, user, this\)/, k);
assert.match(G.styles.card.find((e) => e['--casora-badge-icon-color'])['--casora-badge-icon-color'], /window\.casoraSecCount\(/);
assert.ok(read('custom_components/casora/scripts/local/00-finder.js').includes('window._casoraSecCovers.count(S, hass, user, v, el)'), 'the count asks the covers');
const evalT = (src, vars, st) => new Function('states', 'hass', 'variables', 'user', 'entity', body(src))
  .call({}, st, Object.assign({}, hass, { states: st }), vars, null, null);
set({ covers: ['cover.living', 'cover.kitchen', 'cover.bed'] });
assert.equal(evalT(G.icon, { place: 'home' }, states), 'mdi:shield-alert', 'Home at night: open covers = not secure');
assert.equal(evalT(G.icon, { place: 'room' }, states), 'mdi:shield-check', 'room: covers do not count');
assert.equal(evalT(G.icon, { place: 'home' }, day), 'mdi:shield-check', 'by day: secure');
assert.match(evalT(G.name, { place: 'home' }, states), /2 Jalousien offen/, 'legacy sub-line names them');
set(undefined);
assert.equal(evalT(G.icon, { place: 'home' }, states), 'mdi:shield-check', 'feature off: nothing changes');

// ── Sub-badge and popup templates ──
const B = T.casora_badge_security_covers;
assert.deepEqual(B.template, ['casora_badge_base', 'casora_popup_security_covers']);
const P = T.casora_popup_security_covers;
assert.match(P.tap_action.casora_popup.content, /_casoraSecCovers\.popup/);
assert.match(P.tap_action.casora_popup.title, /'Jalousien'/);
set({ covers: ['cover.living', 'cover.kitchen', 'cover.bed'] });
const nm = new Function('states', 'hass', 'variables', 'user', 'entity', body(B.name)).call({}, states, hass, {}, null, null);
assert.match(nm, /badge-title">Jalousien</); assert.match(nm, /badge-sub">2 geöffnet</);
const disp = new Function('states', 'hass', 'variables', 'user', 'entity', body(B.styles.card[0].display));
assert.equal(disp.call({}, states, hass, { enabled: true }, null, null), 'inline-grid');
assert.equal(disp.call({}, day, hass, { enabled: true }, null, null), 'none', 'hidden by day');
assert.equal(disp.call({}, states, hass, { enabled: false }, null, null), 'none');

// Rows: after „Fenster" in the expanded row (desktop), the inline row (Home only) and the phone's Home row.
const after = (cards) => {
  const i = cards.findIndex((c) => c.template === 'casora_badge_security_covers');
  assert.ok(i > 0, 'card present');
  assert.equal(cards[i - 1].variables.contacts_kind, 'window', 'right after Fenster');
  return cards[i];
};
const R = T.casora_room.custom_fields;
assert.match(after(R.badges_security.card.cards).variables.enabled, /_casoraSecCovers\.show\(states,hass,user,variables,this\)/);
const inl = after(R.badges.card.cards);
assert.equal(inl.variables.inline, true); assert.match(inl.variables.enabled, /show_security_inline/);
const M = T.casora_mobile_sensor_chips.custom_fields;
assert.match(after(M.security_row.card.cards).variables.enabled, /_casoraSecCovers\.show\(states,hass,user,variables,'home'\)/);
// Phone room pages (derived from the room header) never ask for Home.
for (const k of ['rooms_row', 'room_sub_security']) {
  const c = M[k].card.cards.find((x) => x.template === 'casora_badge_security_covers');
  assert.ok(c, k);
  assert.match(c.variables.enabled, /_casoraSecCovers\.show\(states,hass,user,_rv\)/, k + ': no card, no Home');
}

// ── Popup: open ones first with „Schließen", „Alle schließen" for the open ones, then „Geschlossen" ──
set({ covers: ['cover.living', 'cover.kitchen', 'cover.bed', 'cover.gone', 'cover.posonly', 'cover.moving'] });
const pop = C.popup(states, hass, {});
assert.deepEqual(pop.o.top, ['hero']);
assert.ok(pop.o.fields.list.card.watch.includes('sun.sun') && pop.o.fields.list.card.watch.includes('cover.kitchen'), 'live on covers and sun');
const hero = C.sec('hero', null, states, hass);
assert.match(hero, /4 von 5 geöffnet · Bis Sonnenaufgang/);
assert.match(hero, /data-tone="warn"/);
groups.length = 0;
C.sec('list', null, states, hass);
assert.deepEqual(groups.map((g) => g.label), ['Offen', 'Geschlossen', 'Nicht verfügbar']);
const open = groups[0];
assert.deepEqual(open.rows.map((x) => x.label), ['Wohnzimmer Terrasse', 'Küche', 'Dachfenster', 'Flur']);
assert.equal(open.rows[0].action, 'Schließen');
assert.deepEqual(open.rows[0].svc, { domain: 'cover', service: 'close_cover', data: { entity_id: 'cover.living' } });
assert.equal(open.rows[0].sub, 'Wohnzimmer · Geöffnet');
assert.equal(open.rows[1].sub, '40 % geöffnet');
assert.deepEqual(open.rows[2].svc, { domain: 'cover', service: 'set_cover_position', data: { entity_id: 'cover.posonly', position: 0 } },
  'without CLOSE: position 0');
assert.equal(open.rows[3].action, undefined, 'already closing: no button');
assert.equal(open.rows[3].value, 'Schließt');
assert.deepEqual(open.act.svc, { domain: 'cover', service: 'close_cover', data: { entity_id: ['cover.living', 'cover.kitchen', 'cover.moving'] } },
  '„Alle schließen" only for covers with CLOSE');
assert.equal(open.act.text, 'Alle schließen');
assert.equal(groups[1].rows[0].value, 'Geschlossen');
assert.equal(groups[2].rows[0].value, 'Nicht verfügbar');
// One open cover: no „Alle schließen".
set({ covers: ['cover.living', 'cover.bed'] });
groups.length = 0;
C.sec('list', null, states, hass);
assert.equal(groups[0].act, null);
// Everything closed / by day.
set({ covers: ['cover.bed', 'cover.office'] });
assert.match(C.sec('hero', null, day, hass), /Alle geschlossen · Ab Sonnenuntergang/);
set({ covers: ['cover.bed'], covers_night: false });
assert.equal(C.sec('hero', null, day, hass), '<div class="hui-line" data-tone="">Geschlossen</div>');

// ── Studio and storage: section "security" is stored by the integration; since 03.11.2026 a block of the tile
// "Home & devices" (under "Advanced"), found by everyday words, and the earlier jump (page "home", focus) lands there ──
assert.match(read('custom_components/casora/settings.py'), /SECTIONS = \([^)]*"security"/);
const st = read('custom_components/casora/panel/casora-panel-settings.js');
// #209: the block is "Security" now; the covers keep their group "Blinds and gates" inside it.
assert.match(st, /\{ k: "security", personal: \["security"\], title: "Security",[^}]*kw: "[^"]*rollo[^"]*rollladen[^"]*jalousie/);
assert.match(st, /security: "security"/);
const pers = read('custom_components/casora/panel/casora-panel-personal.js');
assert.match(pers, /want\("security"\)/);
assert.match(pers, /covers_night = false/);

// ── #199 "Always show": the sub badge stays on Home by day and with every cover closed; security counts as before ──
const SB = T.casora_badge_security_covers;
const shown = (st, sec) => { set(sec); return evalT(SB.styles.card[0].display, { enabled: true }, st) !== 'none'; };
const sub = (st, sec) => { set(sec); return evalT(SB.name, {}, st); };
const tone = (st, sec) => { set(sec); return evalT(SB.styles.card[1]['--casora-badge-icon-color'], {}, st); };
const closedOnly = ['cover.bed', 'cover.office'];
assert.equal(shown(states, { covers: closedOnly }), false, 'without the switch: all closed hides the badge');
assert.equal(shown(day, { covers: ALL }), false, 'without the switch: hidden by day');
assert.equal(shown(states, { covers: closedOnly, covers_always: true }), true, 'always: all closed at night');
assert.equal(shown(day, { covers: closedOnly, covers_always: true }), true, 'always: all closed by day');
assert.equal(shown(day, { covers: ALL, covers_always: true }), true, 'always: open by day');
assert.equal(shown(states, { covers_always: true }), false, 'always without picked covers: nothing');
assert.match(sub(day, { covers: closedOnly, covers_always: true }), /badge-sub">Alle geschlossen</);
assert.match(sub(day, { covers: ['cover.living', 'cover.bed'], covers_always: true }), /badge-sub">1 geöffnet</, 'by day the open ones are still named');
assert.doesNotMatch(sub(day, { covers: ['cover.bed', 'cover.gone'], covers_always: true }), /Alle geschlossen/, 'an unavailable cover: no "all closed"');
assert.match(sub(states, { covers: ['cover.living', 'cover.bed'] }), /badge-sub">1 geöffnet</, 'night, as before');
assert.match(tone(states, { covers: ['cover.living'], covers_always: true }), /security-warn-color/, 'counting at night: warn');
assert.match(tone(day, { covers: ['cover.living'], covers_always: true }), /security-warn-color/, 'by day open: warn colour like an open window');
assert.match(tone(states, { covers: closedOnly, covers_always: true }), /^var\(--casora-security-ok-color/, 'all closed: ok colour');
set({ covers: closedOnly, covers_always: true });
assert.match(evalT(SB.extra_styles, { enabled: true }, day), /\/i\/cover_closed\.svg/, 'all closed: the closed blind icon');
set({ covers: ['cover.living'], covers_always: true });
assert.match(evalT(SB.extra_styles, { enabled: true }, day), /\/i\/cover_open\.svg/, 'one open: the open blind icon');
set({ covers: ['cover.living'], covers_always: true });
assert.equal(C.scan(day, hass).count, 0, 'always does not count more for security');
assert.equal(evalT(G.icon, { place: 'home' }, day), 'mdi:shield-check', 'security badge stays secure by day');
assert.equal(C.show(day, hass, null, { place: 'home' }), true);
assert.equal(C.show(day, hass, null, { place: 'room' }), false, 'Home only, also with always');
assert.match(pers, /sec\.covers_always = true; else delete sec\.covers_always/);

// ── One rule for "is this blind open" (Open count): security and the blinds tile ask casoraBlindOpen ──
// Expected values written by hand from the GLOSSARY entry "Open count": a position wins (open above the closed-up-to
// point); without a position the state decides (open, opening, stopping = open); unavailable, unknown, missing = null.
const rule = window.casoraBlindOpen;
assert.equal(typeof rule, 'function', 'the shared rule exists');
set({ closed_up_to: 10 });
const bl = (id, state, pos) => Object.assign({ entity_id: id, state, attributes: pos === undefined ? {} : { current_position: pos } });
[
  ['closing, no position', bl('cover.a', 'closing'), false],
  ['stopping, no position', bl('cover.a', 'stopping'), true],
  ['opening, no position', bl('cover.a', 'opening'), true],
  ['open, no position', bl('cover.a', 'open'), true],
  ['closed, no position', bl('cover.a', 'closed'), false],
  ['at rest 0 %', bl('cover.a', 'open', 0), false],
  ['at rest 1 %, up to 10', bl('cover.a', 'open', 1), false],
  ['at rest 10 %, up to 10', bl('cover.a', 'open', 10), false],
  ['at rest 11 %, up to 10', bl('cover.a', 'open', 11), true],
  ['closing at 5 %, up to 10 (moving: the point does not apply)', bl('cover.a', 'closing', 5), true],
  ['unavailable', bl('cover.a', 'unavailable'), null],
  ['unknown', bl('cover.a', 'unknown'), null],
  ['missing', undefined, null],
].forEach(([name, st, want]) => assert.equal(rule(st, st && st.entity_id), want, 'rule: ' + name));
set({ covers: ['cover.a'] });
const only = { 'cover.a': bl('cover.a', 'closing'), 'sun.sun': states['sun.sun'] };
assert.deepEqual(C.scan(only, hass).closed, ['cover.a'], 'closing without position: closed in security');
assert.equal(window.casoraCoverSummary(only, ['cover.a']).open, 0, 'closing without position: closed on the blinds tile');
{
  const mix = { 'cover.a': bl('cover.a', 'open'), 'cover.b': bl('cover.b', 'closed'), 'cover.c': bl('cover.c', 'unavailable'), 'sun.sun': states['sun.sun'] };
  set({ covers: ['cover.a', 'cover.b', 'cover.c'] });
  const m = C.scan(mix, hass);
  assert.deepEqual([m.open, m.closed, m.dead], [['cover.a'], ['cover.b'], ['cover.c']]);
  // Picked is not counted: the total leaves the Unavailable entity out, which stays listed.
  assert.match(C.sec('hero', null, mix, hass), /1 von 2 geöffnet/, 'total Y leaves out the unavailable cover');
  groups.length = 0; C.sec('list', null, mix, hass);
  assert.deepEqual(groups.map((g) => g.label), ['Offen', 'Geschlossen', 'Nicht verfügbar'], 'still listed');
  let stage = null;
  window._casoraUI.stage = (k, o) => { stage = o; return 'S'; };
  window._casoraUI.empty = () => 'EMPTY';
  C.sec('stage', null, mix, hass);
  assert.equal(stage.segs.length, 2, 'dial: one segment per counted cover (Y)');
  // Every picked blind unavailable: hero and Stage say so; no Studio hint.
  const dead = { 'cover.a': bl('cover.a', 'unavailable'), 'cover.b': bl('cover.b', 'unknown'), 'sun.sun': states['sun.sun'] };
  set({ covers: ['cover.a', 'cover.b'] });
  assert.match(C.sec('hero', null, dead, hass), /Nicht verfügbar/);
  assert.doesNotMatch(C.sec('hero', null, dead, hass), /Keine Jalousien/);
  assert.equal(C.sec('stage', null, dead, hass), 'S');
  assert.equal(stage.text, 'Nicht verfügbar');
  assert.equal(stage.empty, undefined, 'no Studio hint');
  assert.equal(stage.segs.length, 0);
  assert.notEqual(C.sec('list', null, dead, hass), 'EMPTY');
}
// casora-core.js not run yet (the loader goes on after 15 s without it): the module must not throw, a blind is just not
// known yet, so the security badge's count and level still work.
{
  const keep = window.casoraBlindOpen;
  delete window.casoraBlindOpen;
  set({ covers: ['cover.a'] });
  const late = { 'cover.a': bl('cover.a', 'open', 80), 'sun.sun': states['sun.sun'] };
  try {
    assert.equal(C.isOpen(late['cover.a']), null, 'without core: not known yet');
    assert.equal(C.count(late, hass, null, { place: 'home' }), 0, 'without core: counts nothing, no error');
    assert.equal(window.casoraSecurityLevel({ states: late, entities: {}, devices: {}, areas: {} }, []), 'ok', 'without core: level still works');
  } finally { window.casoraBlindOpen = keep; }
  assert.equal(C.count(late, hass, null, { place: 'home' }), 1, 'core there: counted again');
}
set(undefined);
console.log('security_covers: ok');
