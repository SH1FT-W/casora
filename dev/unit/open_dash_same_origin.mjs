// Studio "open dashboard" (_openDash) stays on this Home Assistant (CodeQL js/client-side-unvalidated-url-redirection).
//   node dev/unit/open_dash_same_origin.mjs
// @deckt: custom_components/casora/panel/casora-panel.js#_openDash
// HA stores a storage dashboard's url_path as given through lovelace/dashboards/create (only a hyphen is required, no
// slug check), so a url_path like "/evil.example-x" reaches the Studio's list; "/" + p must not turn it into "//host".
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/panel/casora-panel.js', import.meta.url), 'utf8');
const start = src.indexOf('  _openDash(withRoom) {');
const end = src.indexOf('\n  _setDash(url_path) {', start);
assert.ok(start > 0 && end > start, '_openDash found');
const body = src.slice(start, end).replace(/^ {2}_openDash\(withRoom\) \{/, '').replace(/\}\s*$/, '');

const ORIGIN = 'http://ha.local:8123';
function run(url_path, room, list) {
  const assigned = [];
  const window = { location: { assign: (u) => assigned.push(u) } };
  const sessionStorage = { setItem() {}, removeItem() {} };
  const fn = new Function('window', 'sessionStorage', 'MOBILE_FAVORITES', 'roomKeyOf', 'withRoom', body);
  const self = {
    _dashUrl: url_path,
    _dashList: list || [{ url_path, title: 'Home' }],
    _dashForDevice: (u) => u,
    _state: { compact: { rooms: room ? [room] : [] } },
    _room: 0,
  };
  fn.call(self, window, sessionStorage, 'Favorites', (n) => n.toLowerCase(), !!room);
  assert.equal(assigned.length, 1, 'one navigation for ' + JSON.stringify(url_path));
  return assigned[0];
}

// Real dashboards: unchanged addresses.
assert.equal(run('casora-home'), '/casora-home');
assert.equal(run('casora-home', { path: 'kitchen', name: 'Kitchen', variables: {} }), '/casora-home/kitchen');
assert.equal(run('casora_home-mobile', { path: 'kitchen', name: 'Kitchen', variables: {} }), '/casora_home-mobile');
assert.equal(run('lovelace'), '/lovelace');

// Stored url_paths that would leave the host.
for (const evil of ['/evil.example-x', '\\evil.example-x', '\t/evil.example-x', '//evil.example-x',
  'https://evil.example/x-y', '/evil.example-mobile']) {
  const to = run(evil, { path: 'kitchen', name: 'Kitchen', variables: {} });
  assert.equal(new URL(to, ORIGIN + '/casora').origin, ORIGIN, JSON.stringify(evil) + ' stays on this host, got ' + to);
  assert.ok(to.startsWith('/') && !/^\/[\/\\\t\n\r]/.test(to), JSON.stringify(evil) + ' is a path, got ' + to);
}
console.log('open_dash_same_origin: ok');
