// #404: the popup head switch's screen-reader label is "<verb> – <title>". The verb went through casoraTr, the title was
// read from the header as it stood: German ("Beleuchtung") until the page translator had reached the header, so in a
// Dutch dashboard one room read "Uitschakelen – Beleuchtung", another "Uitschakelen – Verlichting".
//   node dev/unit/head_switch_label_translated.mjs
// @deckt: custom_components/casora/scripts/casora-core.js#_syncHeadSwitch
import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-core.js', import.meta.url), 'utf8');
const a = core.indexOf('    _syncHeadSwitch(h) {'), b = core.indexOf('    _toggleHeadSwitch() {', a);
assert.ok(a > 0 && b > a, '_syncHeadSwitch found');
const NL = { Beleuchtung: 'Verlichting', Ausschalten: 'Uitschakelen', Einschalten: 'Inschakelen', Rollos: 'Rolluiken' };
const win = { casoraTr: (s) => NL[s] || s };
const Pop = new Function('window', 'document', 'headSwitchIds', 'return class {\n' + core.slice(a, b) + '\n};')(
  win, { querySelector: () => null }, () => ['light.example_lamp']);
const label = (title, hsLabel, state = 'on') => {
  const attrs = {};
  const p = Object.assign(new Pop(), {
    _headerSwitch: { style: { setProperty() {}, removeProperty() {} }, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute() {}, getAttribute: (k) => attrs[k] },
    _headerTitle: { textContent: title }, _hsLabel: hsLabel || null,
    hasAttribute: (x) => x === 'soft',
  });
  p._syncHeadSwitch({ states: { 'light.example_lamp': { state } } });
  return attrs['aria-label'];
};
assert.equal(label('Beleuchtung'), 'Uitschakelen – Verlichting', 'header not translated yet: the label still in Dutch');
assert.equal(label('Verlichting'), 'Uitschakelen – Verlichting', 'header already translated: unchanged');
assert.equal(label('Keuken', null, 'off'), 'Inschakelen – Keuken', 'a name of its own stays');
assert.equal(label('Beleuchtung', 'Rollos'), 'Uitschakelen – Rolluiken', 'a label of its own is translated as before');
assert.equal(label(''), 'Uitschakelen', 'no title: the verb alone');
console.log('head_switch_label_translated: ok');
