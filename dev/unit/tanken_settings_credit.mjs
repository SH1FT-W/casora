// @deckt: custom_components/casora/panel/casora-panel-settings.js#_csFillTanken
// Studio, Tanken page: the credit line "Data: Tankerkönig, CC BY 4.0" belongs to the Tankerkönig sources
// (integration, key) only; with the Fuel Prices source it must not show. The key form stays under Fuel Prices.
//   node dev/unit/tanken_settings_credit.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadPanel } from './lib/testhaus.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const src = fs.readFileSync(ROOT + 'custom_components/casora/panel/casora-panel-settings.js', 'utf8');
const { P } = await loadPanel();
const fix = (s) => s.replace(/import\.meta\.url/g, '"http://x/casora-panel.js?v=0"').replace(/\bimport\((["'])/g, 'Promise.reject($1');
new Function(fix(src))();
await new Promise((r) => setImmediate(r));
assert.equal(typeof P._csFillTanken, 'function', 'settings module loaded');

// A recording stand-in for DOM nodes: the page appends children, the test reads the texts.
const node = () => ({ style: {}, children: [], className: '', textContent: '', classList: { add() {} }, setAttribute() {},
  appendChild(c) { this.children.push(c); return c; }, append(...c) { this.children.push(...c); },
  querySelector: () => ({ setAttribute() {} }) });
globalThis.document.createElement = node;
const texts = (n) => [n.textContent, ...n.children.flatMap(texts)];

const page = (source) => {
  const me = Object.create(P);
  me._cs = { tk: { source, key_set: false, integration: { stations: 2 }, fuel_prices: { stations: 3 }, status: {},
    cars: [{ device_id: 'D', name: 'Car', fuel: 'e10', sensor: null }] }, F: { radius: 5, cars: {} } };
  me._flowGroup = (host) => host;
  const rows = [];
  me._flowRow = (g, o) => { rows.push(o && o.title); return { row: node() }; };
  me._combo = () => ({ wrap: node() });
  me._csBar = () => {};
  const host = node();
  me._csFillTanken(host);
  return [...texts(host), ...rows];
};
const CREDIT = 'Data: Tankerkönig, CC BY 4.0';
assert.ok(page('integration').includes(CREDIT));
assert.ok(page('key').includes(CREDIT));
assert.ok(page(null).includes(CREDIT));
assert.ok(!page('fuel_prices').includes(CREDIT));
// The key wins over Fuel Prices in tanken.py: its form stays under that source, so one can switch over.
const KEY = 'Free Tankerkönig key';
assert.ok(page('fuel_prices').includes(KEY), 'key form under the Fuel Prices source');
assert.ok(page('key').includes(KEY) && page(null).includes(KEY));
assert.ok(!page('integration').includes(KEY), 'the Tankerkönig integration needs no key');
console.log('tanken_settings_credit: ok');
