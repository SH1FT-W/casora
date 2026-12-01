// Rollback test A: a Casora 26.11.37 reads the filter that the new Studio saved. The old rule is a frozen copy
// (dev/unit/fixtures/calendar_filter_rule_26_11_37.js) loaded alone; the saved settings come from the real Studio
// save ("Save settings") against a fake server, as in calendar_filter_saved_in_studio.mjs.
// @deckt: custom_components/casora/panel/casora-panel-settings.js#_csSave
//   node dev/unit/calendar_rollback_26_11_37.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';

const ROOT = new URL('../../', import.meta.url);
const panelSrc = (m) => fs.readFileSync(new URL(`custom_components/casora/panel/casora-panel-${m}.js`, ROOT), 'utf8');
const frozenRule = fs.readFileSync(new URL('dev/unit/fixtures/calendar_filter_rule_26_11_37.js', ROOT), 'utf8');
const settle = () => new Promise((resolve) => setImmediate(resolve));

// --- The Studio saves the filter words and the Timed first switch.
const { P } = await loadPanel();
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"').replace(/\bimport\((["'])/g, 'Promise.reject($1');
for (const m of ['personal', 'settings']) new Function(fix(panelSrc(m)))();
await settle();

// The store as the new Studio leaves it: plain text filter and the switch in its own section.
let server = { calendar_filter: 'naam vrij', calendar_options: { timed_first: true } };
const callWS = async (msg) => {
  if (msg.type === 'casora/settings/get') return { stored: true, settings: server };
  if (msg.type === 'casora/settings/set') { server = JSON.parse(JSON.stringify(msg.settings)); return { settings: server }; }
  throw Object.assign(new Error('unknown'), { code: 'unknown_command' });
};
const studio = Object.create(P);
studio._hass = { callWS };
studio._cs = { loaded: false, S: {}, S0: '{}', O: {}, O0: '{}' };
studio._csRepaint = () => {};
studio._status = () => {};
studio.shadowRoot = { querySelectorAll: () => [] };
studio._state = null;
studio._csDirty = () => true;
studio._csLiveSave = async () => {};
studio.$ = () => null;
await P._csLoad.call(studio);                 // the form reads the store (the Studio's own normalization runs here)
studio._cs.S0 = JSON.stringify({});           // make the draft count as changed
assert.ok(await P._csSave.call(studio), 'the Studio saved: ' + studio._cs.err);
assert.equal(server.calendar_filter, 'naam vrij', 'the stored filter is plain text');
assert.deepEqual(server.calendar_options, { timed_first: true }, 'the switch is stored in its own section');

// --- Casora 26.11.37: its rule, loaded alone, with the settings that were just stored.
const old = { casoraSettings: () => server, addEventListener() {} };
vm.runInContext(frozenRule, vm.createContext({ window: old, console }));
assert.equal(old.casoraCalendarAllows('Naam vrij', server), false, '26.11.37 still hides the filtered title');
assert.equal(old.casoraCalendarAllows('Tandarts', server), true, '26.11.37 still shows an unfiltered title');
console.log('ok Casora 26.11.37 hides "Naam vrij" with the settings the new Studio saved');
