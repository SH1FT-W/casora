// #383: a Verlauf whose sensor is unavailable showed its last recorded value as „Jetzt“. It is the last known one.
//   node dev/unit/chart_offline_not_now.mjs
// @deckt: custom_components/casora/scripts/casora-chart.js#_line
import fs from 'node:fs';
import assert from 'node:assert/strict';

const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/casora-chart.js', import.meta.url), 'utf8');
const node = () => ({ style: {}, children: [], setAttribute() {}, appendChild(c) { this.children.push(c); }, insertBefore() {}, querySelectorAll: () => [] });
let Chart = null;
const win = { casoraLocale: () => 'de', casoraTr: (s) => s, casoraEsc: String };
new Function('window', 'customElements', 'HTMLElement', 'document', src)(win, { get: () => null, define: (n, c) => { Chart = c; } }, class {},
  { createElementNS: node, createElement: node });

const ID = 'sensor.example_temp', now = Date.now();
const read = (states, series = {}) => {
  const said = [], labels = [];
  const me = Object.create(Chart.prototype);
  Object.assign(me, {
    _c: { kind: 'spark', span: '24h', series: [{ entity: ID, name: 'Temperatur', ...series }] }, _h: { states }, _data: {},
    _spanMs: () => 864e5, _unit: () => '°C', _dec: () => 1, _head: () => null,
    _points: () => [[now - 72e5, 12.1], [now - 36e5, 14.6]],
    _svg: (b, w, h, label) => { labels.push(label); return node(); },
    _say: (ro, v, u, when) => said.push([v, when]),
  });
  me._line(node(), 300);
  return { said: said.at(-1), label: labels[0] };
};

let r = read({ [ID]: { state: '14.2' } });
assert.deepEqual(r.said, ['14,2', 'Jetzt'], 'a live value is „Jetzt“');
assert.match(r.label, /, jetzt 14,2/);
for (const state of ['unavailable', 'unknown']) {
  r = read({ [ID]: { state } });
  assert.deepEqual(r.said, ['14,6', 'Zuletzt'], state + ': the last known value is not „Jetzt“');
  assert.match(r.label, /, zuletzt 14,6/, state + ': the spoken label too');
}
// A mapped state or an attribute has no live number to compare with: unchanged.
assert.equal(read({ [ID]: { state: 'heat' } }, { attribute: 'current_temperature' }).said[1], 'Jetzt');
console.log('chart_offline_not_now: ok');
