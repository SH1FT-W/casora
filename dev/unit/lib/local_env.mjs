// Runs a whole local module (scripts/local/<file>) against a bare window, without HA.
//   bareWindow()      – window/document/timer stubs, enough for start modules to load
//   loadLocal(file)   – runs the module on that window; returns window
import fs from 'node:fs';

const DIR = new URL('../../../custom_components/casora/scripts/local/', import.meta.url);

export function bareWindow() {
  globalThis.window = globalThis;
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, querySelector: () => null, classList: { add() {}, remove() {} } });
  globalThis.document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: el, body: el(), head: el(), documentElement: el() };
  globalThis.addEventListener = () => {};
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
  globalThis.setTimeout = () => 0;
  globalThis.setInterval = () => 0;
  return globalThis;
}

export function loadLocal(file) {
  bareWindow();
  new Function(fs.readFileSync(new URL(file, DIR), 'utf8'))();
  return globalThis;
}

// The whole 01-basis.js on a bare window: call it first, so a test's own stubs come after and win.
export function loadBasis() { return loadLocal('01-basis.js'); }
