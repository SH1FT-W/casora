// Loads the Studio's own panel files whole, with the browser globals they need (no source slicing).
//   loadTypes()  -> window.CASORA_TILE_TYPES, from casora-panel-types.js alone
//   loadPanel()  -> the panel class; types, panel, basis, assist and b-ux are loaded (window.casoraBasis, window.casoraAssist)
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../../../' + p, import.meta.url), 'utf8');
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"');
const noop = () => {};
const P = 'custom_components/casora/panel/';

const globals = () => {
  globalThis.window = globalThis;
  globalThis.addEventListener = noop;
  globalThis.customElements ||= { whenDefined: () => new Promise(noop), get: () => null };
  globalThis.document ||= { querySelector: () => null };
};

export const loadTypes = () => {
  globals();
  new Function(fix(read(P + 'casora-panel-types.js')))();
  return window.CASORA_TILE_TYPES;
};

export const loadPanel = async () => {
  let Panel = null;
  const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), construct: () => stub() });
  globals();
  Object.assign(globalThis, { location: { pathname: '/' }, removeEventListener: noop, setTimeout: () => 0, requestAnimationFrame: () => 0,
    matchMedia: (q) => ({ matches: /reduced-motion/.test(q), addEventListener: noop }), fetch: () => Promise.reject(new Error('offline')),
    HTMLElement: class {}, innerWidth: 1400, innerHeight: 900, document: stub() });
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, configurable: true });
  globalThis.customElements = { get: () => Panel, define: (n, c) => { Panel = c; }, whenDefined: () => new Promise(noop) };
  const info = console.info;
  console.info = noop;
  new Function(fix(read(P + 'casora-panel-types.js')))();
  new Function(fix(read(P + 'casora-panel.js')))();
  globalThis.customElements.whenDefined = () => Promise.resolve();
  new Function(fix(read(P + 'casora-panel-basis.js')))();
  new Function(fix(read(P + 'casora-panel-assist.js')))();
  new Function(fix(read(P + 'casora-panel-b-ux.js')))();
  await new Promise((r) => setImmediate(r));
  console.info = info;
  return Panel;
};
