// @deckt: custom_components/casora/scripts/casora-core.js#_casoraNPSyncBarsUnlessDragging
// Previous/next while a seek drag is held: the real tap handler (casora-core) restarts the other bars at once and again
// after 5.1 s, and neither moves the bar under the held drag. Loads all dashboard scripts (lib/dashboard_scripts.mjs);
// bars and touch / mouse input come from lib/seek_drag.mjs.
//   node dev/unit/np_seek_skip.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { withStub } from './lib/dom_env.mjs';
import { loadDashboardScripts } from './lib/dashboard_scripts.mjs';
import { ENT, heldDrag, makeBar, makeDispatch, makeDocL, makeFinger, makeRoot } from './lib/seek_drag.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, ROOT), 'utf8');
const T0 = Date.parse('2026-11-01T12:00:00Z');
let now = T0 + 60000;
Date.now = () => now;

const services = [];
const ha = { hass: { states: {}, callService: (...args) => services.push(args) } };
const { docL, add } = makeDocL();
const root = makeRoot();
globalThis.document = withStub(Object.assign(root, {
  addEventListener: add,
  querySelector: (sel) => (sel === 'home-assistant' ? ha : null),
}));
const dispatch = makeDispatch(docL);

// Real intervals of the scripts would keep the process alive: none is needed here.
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};

const failed = await loadDashboardScripts(read, ROOT);
assert.deepEqual(failed, [], 'dashboard scripts load');
window.casoraHaptic = window.casoraHaptic || (() => {});
// From here on the timers are captured, not run: the 5.1 s restart and the 10.1 s sync wait for the test.
const timers = [];
globalThis.setTimeout = (fn, ms) => { timers.push({ fn: fn, ms: ms }); return timers.length; };
globalThis.clearTimeout = () => {};
globalThis.dispatchEvent = () => true;

// The ⏮/⏭ button: a tap sends its service through casora-core's tap handler.
const tapOn = (service) => ({
  isConnected: true, listeners: {},
  dataset: { casoraSvc: JSON.stringify({ domain: 'media_player', service: service, target: { entity_id: ENT } }) },
  classList: { contains: () => false }, getAttribute: () => null, hasAttribute: () => false, getRootNode: () => root,
  closest: () => null, querySelector: () => null, querySelectorAll: () => [],
});

// The tap goes through casoraConfirmSpec, a promise: the service and the 5.1 s timer come after one turn.
const settle = () => new Promise((resolve) => setImmediate(resolve));

async function heldThenTap(kind, name, service) {
  const label = kind + ' ' + name;
  const start = now;
  delete window._casoraNPSkips[ENT];
  ha.hass.states[ENT] = { state: 'paused', attributes: { media_position: 20, media_position_updated_at: new Date(start).toISOString() } };
  const cur = makeBar(root, { at: start }), other = makeBar(root, { at: start });
  const f = heldDrag(makeFinger(dispatch, cur.bar, kind), (ms) => { now = start + ms; });   // held at 50 s
  now = start + 6000;
  timers.length = 0;
  dispatch('click', tapOn(service));
  await settle();
  assert.equal(cur.fill.style.width, '50.00%', label + ': the restart keeps the held line at once');
  assert.equal(other.fill.style.width, '0.00%', label + ': the other bar restarts at once');
  const delayed = timers.filter((t) => t.ms === 5100);
  assert.equal(delayed.length, 1, label + ': one 5.1 s restart is set');
  now = start + 11100;
  delayed[0].fn();
  assert.equal(cur.fill.style.width, '50.00%', label + ': the 5.1 s restart keeps the held line');
  assert.equal(other.fill.style.width, '20.00%', label + ': the other bar follows the player again');
  now = start + 11200;
  f.up(50);
  assert.deepEqual(services.at(-1), ['media_player', 'media_seek', { seek_position: 50 }, { entity_id: ENT }], label + ': release seeks to the held 50 s');
  cur.bar.isConnected = false;
  other.bar.isConnected = false;
}

for (const kind of ['touch', 'mouse']) {
  await heldThenTap(kind, 'next', 'media_next_track');
  await heldThenTap(kind, 'previous', 'media_previous_track');
}
console.log('ok np_seek_skip');
