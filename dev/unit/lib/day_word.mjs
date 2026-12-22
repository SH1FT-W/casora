// Loads window.casoraDayWord (00-finder.js, block casora-day-word) into a window-like object, for tests that run
// one module on its own.
import fs from 'node:fs';
import vm from 'node:vm';
import { loadSaverClock } from './core_clock.mjs';

const src = fs.readFileSync(new URL('../../../custom_components/casora/scripts/local/00-finder.js', import.meta.url), 'utf8');
const block = () => {
  const a = src.indexOf('// casora-day-word:start'), b = src.indexOf('// casora-day-word:end');
  if (a < 0 || b < a) throw new Error('casora-day-word block not found in 00-finder.js');
  return src.slice(a, b);
};
// The block counts days with the Display zone helpers (casora-time.js): loaded along unless the test brought its own.
export function loadDayWord(win) {
  if (!win.casoraDayStart) loadSaverClock(win);
  new Function('window', block())(win);
  return win.casoraDayWord;
}
// Same, inside a vm context (its own Date, e.g. a test clock): for tests that run 06-kalender.js in vm.createContext.
export function loadDayWordIn(ctx) {
  if (!ctx.window.casoraDayStart) loadSaverClock(ctx.window, ctx.document ? { document: ctx.document } : {});
  vm.runInContext(block(), ctx);
  return ctx.window.casoraDayWord;
}
