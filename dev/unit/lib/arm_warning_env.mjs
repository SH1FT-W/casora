// Shared by the Arm warning's unit tests (alarm_rueckfrage.mjs, alarm_rueckfrage_haus.mjs), without HA.
//   armEnv() – the finder and the core's Arm warning in a bare window with a fake dialog host:
//              { w, hass, states, set, shown, host }  (states: replace env.states to swap the house; host: the open dialog)
// All devices and names are invented.
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../../../custom_components/casora/' + p, import.meta.url), 'utf8');

export function armEnv() {
  globalThis.window = globalThis;
  globalThis.document = { querySelector: () => null };
  globalThis.customElements = { whenDefined: () => new Promise(() => {}), get: () => null };
  new Function(read('scripts/local/00-finder.js'))();

  const core = read('scripts/casora-core.js');
  const block = (start, end) => { const i = core.indexOf(start); return core.slice(i, core.indexOf(end, i) + end.length); };

  const env = { states: {}, host: null, shown: {} };
  env.set = (id, state, attrs = {}) => { env.states[id] = { entity_id: id, state, attributes: attrs }; };
  env.hass = { user: { id: 'admin' }, get states() { return env.states; }, entities: {}, devices: {}, areas: {} };
  const doc = {
    querySelector: (s) => (s === 'home-assistant' ? { hass: env.hass } : null),
    addEventListener() {}, removeEventListener() {},
    body: { appendChild: (h) => { env.host = h; } },
    createElement: () => {
      const parts = {};
      return { classList: { add() {} }, addEventListener() {}, remove() { env.host = null; }, setAttribute() {},
        attachShadow: () => ({ set innerHTML(v) {}, querySelector: (s) => (parts[s] = parts[s] || {
          focus() {}, classList: { add: (c) => { env.shown[s + '.class'] = c; } },
          set textContent(v) { env.shown[s] = v; } }) }),
        parts };
    },
  };
  // One shared window in the browser: the core finds the finder's globals there.
  const w = { addEventListener() {}, casoraHaptic() {} };
  Object.keys(globalThis).filter((k) => k.startsWith('casora')).forEach((k) => { w[k] = globalThis[k]; });
  new Function('window', 'document', 'WeakSet', 'CustomEvent', 'setTimeout',
    block('(function () {\n  var hassUser', '})();\n') + block('(function () {\n  if (window.__casoraAskFirst)', '})();\n'))(
    w, doc, WeakSet, class {}, () => {});
  // The finder's badge functions ask the core's "Who sees this?" through the global window.
  globalThis.casoraSeesEntity = w.casoraSeesEntity;
  env.w = w;
  return env;
}
