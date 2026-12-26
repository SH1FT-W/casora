// The media library's script (local/59-media-library.js) run on a window stand-in, for the tests that evaluate the Player
// popup's template: the template asks the library for the volume (L.volume), the same rule the library's bar uses.
// Only the globals the script touches when it loads are stubbed.
import fs from 'node:fs';

const SRC = fs.readFileSync(new URL('../../../custom_components/casora/scripts/local/59-media-library.js', import.meta.url), 'utf8');

export function mediaLibrary() {
  const win = {};
  new Function('window', 'document', 'customElements', 'HTMLElement', SRC)(win, {}, { get: () => null, define() {} }, class {});
  return win._casoraMediaLibrary;
}
