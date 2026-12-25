// A browser-like global environment for loading the dashboard scripts (lib/dashboard_scripts.mjs) in Node.
//   import { noop, stub, withStub, quiet } from './lib/dom_env.mjs';
// Importing it installs the globals (window = globalThis, document as a stub, no-op observers …). Timers are left
// real: a test that needs a timer to fire (openViaCard waits 120 ms) keeps it; no_eval.mjs stubs them itself.
export const noop = () => {};
// Any member, call or construct gives another stub: the scripts touch far more of the DOM than a test models.
export const stub = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? () => stub() : stub()),
  apply: () => stub(), construct: () => stub(),
});
// An object whose missing members are stubs.
export const withStub = (o) => new Proxy(o, { get: (t, k) => (k in t ? t[k] : stub()) });

const G = globalThis;
G.window = G;
G.document = stub();
G.customElements = { get: () => null, define: noop, whenDefined: () => new Promise(noop) };
G.HTMLElement = class { attachShadow() { return stub(); } };
G.location = { pathname: '/casora/home', search: '', hash: '', origin: 'http://ha.local' };
G.matchMedia = () => ({ matches: false, addEventListener: noop, addListener: noop });
G.addEventListener = noop; G.removeEventListener = noop;
G.getComputedStyle = () => ({ getPropertyValue: () => '' });
G.MutationObserver = class { observe() {} disconnect() {} };
G.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
G.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
G.CustomEvent = class { constructor(t, d) { this.type = t; Object.assign(this, d); } };
G.Event = class { constructor(t) { this.type = t; } };
G.innerWidth = 1400; G.innerHeight = 900;
Object.defineProperty(G, 'localStorage', { value: { getItem: () => null, setItem: noop, removeItem: noop }, configurable: true });
Object.defineProperty(G, 'navigator', { value: { userAgent: 'node', language: 'de', vibrate: noop }, configurable: true });
G.fetch = () => Promise.reject(new Error('offline'));

// Runs f with console output muted (the scripts log while they load).
export const quiet = (f) => {
  const k = ['info', 'warn', 'log', 'error', 'debug'], saved = k.map((x) => console[x]);
  k.forEach((x) => { console[x] = noop; });
  try { return f(); } finally { k.forEach((x, i) => { console[x] = saved[i]; }); }
};
