// The screen-reader live region of <casora-chart> (.srt) must hold the real reading once the history has arrived.
// The first draw runs before the data and writes the loading reading "– W, "; the default reading of the first draw
// with data was skipped by a guard (w !== this._def), so a screen reader kept reading "– ,".
// A polite live region announces every write, so the default reading of a later draw must not be written again.
//   node dev/unit/chart_live_region.mjs
// @deckt: custom_components/casora/scripts/casora-chart.js#_say,_line
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-chart.js', import.meta.url), 'utf8');
let Chart = null;
// A DOM that records only what the draw needs: nodes with children, text and attributes.
const node = () => ({
  children: [], style: {}, _a: {}, textContent: '', clientWidth: 300,
  appendChild(n) { this.children.push(n); return n; }, insertBefore(n) { this.children.push(n); return n; },
  setAttribute(k, v) { this._a[k] = v; }, removeAttribute() {}, addEventListener() {}, querySelectorAll: () => [],
  classList: { add() {}, remove() {} },
  set innerHTML(h) { this.children = [{ textContent: '' }, { textContent: '' }, { textContent: '' }]; },
});
const document = { createElement: node, createElementNS: node };
const win = { casoraLocale: () => 'de', casoraTr: (s) => s, casoraEsc: (s) => String(s) };
loadSaverClock(win);
new Function('window', 'customElements', 'HTMLElement', 'document', src)(win, { get: () => null, define: (n, c) => { Chart = c; } }, class {}, document);
assert.ok(Chart, 'casora-chart defined');

const live = node(), box = node();
const root = { getElementById: () => box, querySelector: (q) => (q === '.srt' ? live : node()) };
const el = Object.create(Chart.prototype);
Object.assign(el, { shadowRoot: root, isConnected: true, _sel: 0, _h: { states: { 'sensor.power': { state: '620', attributes: { unit_of_measurement: 'W' } } } },
  _c: { kind: 'line', span: '4h', source: 'auto', series: [{ entity: 'sensor.power', name: 'Vermogen' }] } });

const now = Date.now();
el._data = null; el._draw();
assert.equal(live.textContent, '– W, ', 'loading: the placeholder');
el._data = { src: 'history', raw: { 'sensor.power': [[now - 3 * 36e5, 1464], [now - 36e5, 900]] } }; el._draw();
assert.match(live.textContent, /620/, 'data: the live region holds the real reading, got "' + live.textContent + '"');
assert.ok(!live.textContent.startsWith('–'), 'no placeholder');
// A later update (a new state, a redraw) is not announced again: the default reading stays as it was.
const first = live.textContent;
el._h.states['sensor.power'].state = '700'; el._draw();
assert.equal(live.textContent, first, 'update: the live region is not rewritten, got "' + live.textContent + '"');
console.log('OK chart_live_region');
