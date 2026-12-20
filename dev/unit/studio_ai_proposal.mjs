// @deckt: custom_components/casora/panel/casora-panel-settings.js#_csTakeProposal,_load custom_components/casora/panel/casora-panel.js#dashScopedKeys
// An AI's proposal (studio_ai.py, casora_studio_propose) reaches the Studio's draft: when a dashboard loads, the Studio
// asks casora/studio/proposal once and writes the changes like an edit of these settings (every room, mirrored to the
// phone), marks the dashboard changed and says so. It never saves. Only admins ask; unknown keys are left out.
// studio_schema.py (tools/build-studio-schema.mjs) only lists keys the Studio treats as dashboard-wide.
//   node dev/unit/studio_ai_proposal.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir = new URL('../../custom_components/casora/panel/', import.meta.url);
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const noop = () => {};
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
globalThis.window = { addEventListener: noop, location: { pathname: '/' }, matchMedia: () => ({ matches: false, addEventListener: noop }) };
globalThis.HTMLElement = class {};
globalThis.customElements = { get: () => null, define: noop, whenDefined: () => new Promise(() => {}) };
globalThis.document = stub();
globalThis.localStorage = { getItem: () => null, setItem: noop };
const info = console.info;
console.info = noop;
new Function(fix(fs.readFileSync(new URL('casora-panel-types.js', dir), 'utf8')))();
new Function(fix(fs.readFileSync(new URL('casora-panel.js', dir), 'utf8')))();
console.info = info;
const I = window.__casoraPanelInternals;
const scoped = new Set(I.dashScopedKeys());

// The schema for the AI only names dashboard-wide keys of the panel.
const py = fs.readFileSync(new URL('../studio_schema.py', dir), 'utf8');
const keys = [...py.matchAll(/"key": "([^"]+)"/g)].map((m) => m[1]);
assert.ok(keys.length > 50, 'schema has the settings');
assert.deepEqual(keys.filter((k) => !scoped.has(k)), [], 'every schema key is dashboard-wide in the Studio');

// The settings module on a fake panel prototype.
let loads = 0;
const P = { _load: async function () { loads++; return true; }, _markDirty() { this.dirty = (this.dirty || 0) + 1; }, _done() {}, _leaveStudioOk() {}, _resetUndo() {} };
const win = { __casoraPanelInternals: I };
new Function('window', 'document', 'customElements', 'localStorage', fs.readFileSync(new URL('casora-panel-settings.js', dir), 'utf8'))(
  win, { createElement: () => ({ style: {}, classList: { add() {}, toggle() {}, contains() { return false; } }, setAttribute() {}, appendChild() {} }), getElementById: () => null },
  { whenDefined: () => ({ then(f) { f(); } }), get: (n) => (n === 'casora-panel' ? { prototype: P } : null) }, { getItem: () => null });

const panel = (proposal, admin = true) => {
  const asked = [], mirrored = [], said = [];
  const rooms = [{ path: 'home', variables: { laundry_inside: '4h', casora_screensaver: '10' } }, { path: 'kitchen', variables: { laundry_inside: '4h' } }];
  const self = Object.create(P);
  Object.assign(self, {
    _stateUrl: 'casora-home', _dashUrl: 'casora-home', _state: { compact: { rooms } },
    _hass: { user: { is_admin: admin }, callWS: async (m) => { asked.push(m); return { proposal }; } },
    _mirrorToPair: (k, v, rs) => mirrored.push([k, v, rs.length]), _status: (m, kind) => said.push([m, kind]),
  });
  return { self, rooms, asked, mirrored, said };
};

// A proposal: two known keys (one back to its default), one unknown.
const p = panel({ changes: { laundry_inside: null, casora_screensaver_wake_except: 'media_player.living_tv', not_a_setting: 1 }, at: 1 });
await p.self._load();
assert.equal(loads, 1, 'the dashboard loads first');
assert.deepEqual(p.asked, [{ type: 'casora/studio/proposal', url_path: 'casora-home' }], 'asks once for this dashboard');
for (const r of p.rooms) {
  assert.equal('laundry_inside' in r.variables, false, 'back to the default: the key goes in every room');
  assert.equal(r.variables.casora_screensaver_wake_except, 'media_player.living_tv', 'set in every room');
  assert.equal('not_a_setting' in r.variables, false, 'unknown keys are left out');
}
assert.equal(p.rooms[0].variables.casora_screensaver, '10', 'other settings stay');
assert.deepEqual(p.mirrored, [['laundry_inside', undefined, 2], ['casora_screensaver_wake_except', 'media_player.living_tv', 2]], 'mirrored to the phone');
assert.equal(p.self.dirty, 1, 'the dashboard counts as changed (Save settings / discard)');
assert.equal(p.self._csDashTouched, true, 'the settings bar owns the change');
assert.match(p.said[0][0], /AI proposal filled in: 2 changes/);

// No proposal, or not an admin: nothing changes.
const none = panel(null);
await none.self._load();
assert.equal(none.self.dirty, undefined);
assert.equal(none.rooms[0].variables.laundry_inside, '4h');
const plain = panel({ changes: { laundry_inside: 'off' } }, false);
await plain.self._load();
assert.deepEqual(plain.asked, [], 'a non-admin does not ask');
assert.equal(plain.rooms[0].variables.laundry_inside, '4h');
console.log('studio_ai_proposal: ok');
