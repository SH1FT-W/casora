// Shared by the Tanken tests: window/document stubs, then 12-tanken.js is run and its API returned.
//   loadTanken(entities) – window._casoraTank; entities: the hass.entities the stub document hands out
import fs from 'node:fs';
import { loadSaverClock } from './core_clock.mjs';

export const loadTanken = (entities = {}) => {
  globalThis.window = globalThis;
  loadSaverClock(window);
  globalThis.document = { querySelector: () => ({ hass: { entities, locale: { language: 'de' } } }), addEventListener: () => {} };
  const src = fs.readFileSync(new URL('../../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
  new Function(src)();
  return window._casoraTank;
};
