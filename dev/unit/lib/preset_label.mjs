// Loads window.casoraPresetLabel (casora-core.js) into a window-like object, for tests that run the fan popups'
// template code on its own.
import fs from 'node:fs';

const core = fs.readFileSync(new URL('../../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
export function loadPresetLabel(win) {
  const a = core.indexOf('  var PRESET = {'), b = core.indexOf('  // A raw value HA had no words for', a);
  if (a < 0 || b < a) throw new Error('casoraPresetLabel not found in casora-core.js');
  new Function('window', core.slice(a, b))(win);
  return win.casoraPresetLabel;
}
