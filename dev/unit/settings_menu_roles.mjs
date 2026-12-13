// ⋯ menu (casora_settings_button): "Dashboard bearbeiten" opens the Studio, so only admins see it
// (Prüfung 2 fam-07). The "Home Assistant" entry opens HA's sidebar. Not in the Companion app (a swipe from the edge
// does, 02.11.2026), not in kiosk mode, not while the sidebar is on screen; in a phone browser that swipe switches apps,
// so the entry is the only way there (#382).
// Prüfrunde u09-13: the reload entry has a word of its own („Neu laden“). „Aktualisieren“ is also the update button,
// and French/Dutch translate that as installing an update („Mettre à jour“, „Bijwerken“).
//   node dev/unit/settings_menu_roles.mjs
// @deckt: dashboards/casora/button_card_templates.json#casora_settings_button
import fs from 'node:fs';
import assert from 'node:assert/strict';

const T = JSON.parse(fs.readFileSync(new URL('../../dashboards/casora/button_card_templates.json', import.meta.url), 'utf8'));
const src = T.casora_settings_button.tap_action.javascript.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');

// Just enough DOM to build the menu.
const el = (tag) => {
  const e = { tagName: tag, children: [], style: { setProperty() {}, removeProperty() {} }, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); return c; },
    getBoundingClientRect: () => ({ left: 0, right: 40, top: 0, bottom: 40, width: 40, height: 40 }),
    offsetWidth: 200, contains: () => false, remove() {}, textContent: '' };
  return e;
};
const run = (user, env = {}) => {
  const sent = [];
  const body = el('body');
  globalThis.document = { querySelector: (q) => (q === 'home-assistant' && env.ha ? { shadowRoot: { querySelector: () => ({
    shadowRoot: { querySelector: () => ({ getBoundingClientRect: () => ({ width: env.bar || 0, right: env.bar || 0 }) }) },
    dispatchEvent: (e) => sent.push(e.type) }) } } : null), createElement: el, body, addEventListener() {}, removeEventListener() {} };
  globalThis.window = { matchMedia: () => ({ matches: true }), innerWidth: 393, addEventListener() {}, removeEventListener() {},
    location: { pathname: '/dash-mobile/home' }, navigator: { userAgent: env.ua || 'Mozilla/5.0 (iPhone) Version/27.2 Mobile Safari/604.1' }, ...(env.win || {}) };
  const host = { shadowRoot: null, style: { setProperty() {}, removeProperty() {} }, getBoundingClientRect: () => ({ right: 380, bottom: 800 }) };
  new Function('hass', 'variables', 'user', src).call(host, { user, ...(env.hass || {}) }, {}, user);
  const menu = body.children[0];
  const labels = menu.children.map((b) => b.children[1].textContent);
  if (env.tap) { menu._close = () => {}; menu.children[labels.indexOf(env.tap)].onclick(); return sent; }
  return labels;
};

const admin = run({ is_admin: true, id: 'a' });
assert.ok(admin.includes('Dashboard bearbeiten'), 'admin keeps the Studio entry');
assert.ok(!admin.includes('Home Assistant'), 'admin: no "Home Assistant" entry');
const kid = run({ is_admin: false, id: 'k' });
assert.ok(!kid.includes('Dashboard bearbeiten'), 'non-admin: no Studio entry (it did nothing)');
assert.ok(!kid.includes('Home Assistant'), 'non-admin: no "Home Assistant" entry');
assert.deepEqual(kid, ['Neu laden'], 'non-admin: only "Neu laden" is left');
// #382: a browser with the sidebar out of sight gets the way to it, admin or not; the tap sends HA's own event.
const has = (env) => run({ is_admin: false, id: 'k' }, { ha: true, ...env }).includes('Home Assistant');
assert.equal(has({}), true, 'phone browser: the entry is there');
assert.deepEqual(run({ is_admin: true, id: 'a' }, { ha: true, tap: 'Home Assistant' }), ['hass-toggle-menu'], 'it opens the sidebar');
assert.equal(has({ bar: 256 }), false, 'desktop: the sidebar is on screen');
assert.equal(has({ ua: 'Home Assistant/2026.12.1 (io.robbie.HomeAssistant; iOS 27.2.1) Mobile/HomeAssistant' }), false, 'iOS app: the edge swipe does it');
assert.equal(has({ win: { externalApp: {} } }), false, 'Android app');
assert.equal(has({ win: { fully: {} } }), false, 'wall tablet in Fully Kiosk');
const km = (kiosk_mode) => ({ win: { KioskMode: {}, _casoraLovelaceCfg: () => ({ kiosk_mode }) } });
assert.equal(has(km({ hide_header: true })), true, 'kiosk-mode loaded, only the header hidden (every Casora dashboard)');
assert.equal(has(km({ hide_sidebar: true })), false, 'the dashboard hides the sidebar on purpose');
assert.equal(has(km({ kiosk: true })), false, 'full kiosk');
assert.equal(has(km({ non_admin_settings: { kiosk: true } })), false, 'kiosk for this account');
assert.equal(has(km({ admin_settings: { kiosk: true } })), true, 'kiosk for admins only: not this account');
assert.equal(has({ hass: { kioskMode: true } }), false, "HA's own kiosk mode");
for (const l of ['en', 'fr', 'nl', 'es', 'it', 'pl', 'pt', 'nb']) {
  const ex = JSON.parse(fs.readFileSync(new URL(`../../custom_components/casora/translations/dashboard/phrases/${l}.json`, import.meta.url), 'utf8')).exact;
  assert.ok(ex['Neu laden'] && ex['Neu laden'] !== ex['Aktualisieren'], l + ': reload is not the update word');
}
console.log('settings_menu_roles: ok');
