// Runs the screensaver module (scripts/local/46-screensaver.js) in a vm box with the stubs it needs, and returns its
// API (window._casoraSaver). Shared by the screensaver tests that need the same setup (ADR 0019). intl: a stand-in
// for Intl (a test that counts formatters); win: the window the module gets.
import fs from 'node:fs';
import vm from 'node:vm';
import { loadCalendarStore } from './calendar_window.mjs';

const SAVER = new URL('../../../custom_components/casora/scripts/local/46-screensaver.js', import.meta.url);

export function loadSaver(win, { intl = Intl } = {}) {
  const box = { window: win, console, Intl: intl, Date, Math, parseFloat, isFinite, isNaN, parseInt, String, Number, JSON, Object, Array, Promise,
    setInterval: () => 0, clearInterval() {}, location: { search: '', pathname: '/' } };
  vm.createContext(box);
  loadCalendarStore(win);
  vm.runInContext(fs.readFileSync(SAVER, 'utf8'), box);
  return win._casoraSaver;
}
