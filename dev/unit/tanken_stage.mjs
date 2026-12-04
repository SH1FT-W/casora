// Tanken view: the map is the popup's Stage (handbook §4: square, as wide as its column, no heading), the radius circle
// sits in the exact centre of the box, a station without a logo shows the pump icon (never initials), the cheapest
// cards show the full name, the list shows 12 rows and „Alle (n)“, and the layout goes through colBalance.
//   node dev/unit/tanken_stage.mjs
// Not covered (Test HA): real column gaps, the tap on „Alle (n)“, why Fuel Prices stations arrive without a brand.
// @deckt: custom_components/casora/scripts/local/12-tanken.js#frame,map,pins,K.mark,K.lg,K.html,top3,list
import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { querySelector: () => ({ hass: { entities: { x: { device_id: 'D' } }, locale: { language: 'de' } } }), addEventListener: () => {} };
const src = fs.readFileSync(new URL('../../custom_components/casora/scripts/local/12-tanken.js', import.meta.url), 'utf8');
new Function(src)();
const K = window._casoraTank;
window.casoraLocale = () => 'de';
window._casoraHH = { on: () => true };
window._casoraCar = { map: () => ({ a: 'x' }), read: () => ({}) };
const calls = [];
window._casoraUI = {
  segments: () => '<segs>', line: (a) => a, label: (x) => '<label>' + x + '</label>', tokens: {},
  group: (rows) => rows.map((r) => (r.image ? '<img src="' + r.image + '">' : '') + '<row>' + r.label + '</row>').join(''),
  more: (id, html, o) => '<more>' + o.label + '|' + html + '</more>',
  colBalance: {
    plan: { k: 0, one: false },
    id: (kind, f, keys, ent) => { calls.push(['id', kind, keys]); return 'tanken:' + keys; },
    split: (id, n) => { calls.push(['split', id, n]); return window._casoraUI.colBalance.plan; },
    reg: (id, spec) => { calls.push(['reg', id, spec]); return ' /*casora-bal:t#1*/'; },
  },
};

const mk = (n, over) => Object.assign({ n: 'Station ' + n, b: '', p: 1.7 + n / 100, o: true, d: n, x: n % 3 - 1, y: n % 2 - 0.5 }, over);
const states = (stations, extra) => ({ 'sensor.casora_tanken_d_e10': { state: '1.7', attributes: Object.assign({
  car_device_id: 'D', radius_km: 5, fuel: 'e10', source: 'key', low: 1.6, high: 1.8, typical: Array(24).fill(1.7), stations }, extra) } });
const html = (stations, wide = true, bw = 900, extra) => K.html('p', states(stations, extra), 'guenstig', wide, bw);
const three = [mk(1), mk(2), mk(3)];

// 1. The radius circle's centre is the centre of the square map box.
{
  const h = html(three);
  const vb = h.match(/<svg class="ct-map" viewBox="0 0 (\d+) (\d+)"/);
  assert.ok(vb, 'dot map drawn');
  assert.equal(vb[1], vb[2], 'the map box is square');
  assert.equal(+vb[1], 437, 'as wide as its column: (900 - 26) / 2');
  const reach = h.match(/class="ct-reach" cx="([\d.]+)" cy="([\d.]+)"/);
  assert.equal(+reach[1], 218.5);
  assert.equal(+reach[2], 218.5, 'no bottom reserve: the circle is in the middle');
}

// 2. No logo: the pump icon, never initials – in the list, on the cheapest cards, and when a logo image fails to load.
{
  const noBrand = mk(1, { n: 'Esso Express (A1)', b: '' });
  const mark = K.mark(noBrand, 38, false);
  assert.ok(mark.includes('mask:url('), 'pump icon');
  assert.ok(!/>[A-Z?]{1,2}</.test(mark), 'no initials in the mark: ' + mark);
  const h = html([noBrand, mk(2)]);
  assert.ok(!h.includes('data-logo="kuerzel"'), 'no initials anywhere in the view');
  assert.equal(h.split('data-logo="pumpe"').length - 1, 4, 'two stations, each on a card and in the list');

  const esso = mk(3, { b: 'Esso' });
  assert.ok(K.mark(esso, 38, false).includes('<img '), 'a branded station tries its logo');
  const span = { style: { display: 'none' } };
  const attrs = { 'data-b': 'Esso' };
  const box = { style: {}, getAttribute: (a) => attrs[a], setAttribute: (a, v) => { attrs[a] = v; }, querySelector: () => span };
  const img = { getAttribute: () => 'u', parentNode: box, remove() {}, style: { cssText: '' } };
  K.lg(img, true);
  assert.equal(attrs['data-logo'], 'pumpe', 'a failed logo falls back to the pump');
  assert.notEqual(span.style.display, 'none', 'the pump is shown');
}

// 3. The cheapest cards show the full station name (the CSS cuts it with „…“), not its last two words.
{
  const h = html([mk(1, { n: 'Esso Express (A1)' }), mk(2, { n: 'Freie Tankstelle Mühlweg' })]);
  const top = h.split('class="ct-top"')[1].split('In der Nähe')[0];
  assert.ok(top.includes('>Esso Express (A1)<'), top);
  assert.ok(top.includes('>Freie Tankstelle Mühlweg<'), top);
  assert.ok(/text-overflow:ellipsis/.test(top), 'cut with an ellipsis');
}

// 4. The list shows the first 12 rows and „Alle (n)“; the rest unfolds in place, so no station is out of reach.
{
  const many = Array.from({ length: 15 }, (_, i) => mk(i + 1));
  const h = html(many);
  const list = h.split('<label>In der Nähe</label>')[1];
  const [shown, rest] = list.split('<more>');
  assert.equal(shown.split('<row>').length - 1, 12, 'first 12 rows');
  assert.ok(rest.startsWith('Alle 15 anzeigen|'), 'the „Alle (n)“ row: ' + rest.slice(0, 40));
  assert.equal(rest.split('<row>').length - 1, 3, 'the other 3 stations are behind it');
  assert.ok(!rest.includes('casora-tank-logo:'), 'their marks are drawn');
  assert.ok(!h.includes('weitere'), 'no „und N weitere“ text');
  assert.ok(!html(many.slice(0, 12)).includes('<more>'), '12 rows: no „Alle (n)“');
}

// 5. Layout through colBalance (handbook §2, §4, §7.1): left the map Stage + Aanbeveling (it carries the day curve = the
//    Verlauf), right Goedkoopst, then In de buurt. Rule A / B come from colBalance (its plan decides, no own code).
{
  const CB = window._casoraUI.colBalance;
  const at = (h, t) => { const i = h.indexOf(t); assert.ok(i >= 0, 'missing ' + t); return i; };
  const A = '<label>Empfehlung</label>', G = '<label>Am günstigsten</label>', N = '<label>In der Nähe</label>', M = 'class="ct-mapbox"';
  const split2 = (h) => { const i = at(h, 'class="ct-r"'); return [h.slice(0, i), h.slice(i)]; };

  CB.plan = { k: 0, one: false };
  calls.length = 0;
  let h = html(three);
  let [l, r] = split2(h);
  assert.ok(l.includes(M) && l.includes(A) && !l.includes(G) && !l.includes(N), 'left: map + Aanbeveling');
  assert.ok(at(l, M) < at(l, A), 'the Stage comes first in the left column');
  assert.ok(!l.slice(l.indexOf('class="ct-l"'), at(l, M)).includes('<label>'), 'no heading over the Stage');
  assert.ok(r.includes(G) && r.includes(N) && at(r, G) < at(r, N), 'right: Goedkoopst, then In de buurt');
  assert.deepEqual(calls.filter((c) => c[0] === 'split').map((c) => c[2]), [2], 'colBalance gets the two right items');
  const reg = calls.find((c) => c[0] === 'reg')[2];
  assert.equal(reg.reuse, true);
  assert.equal(typeof reg.measure, 'function');
  assert.equal(typeof reg.apply, 'function');
  assert.ok(h.includes('/*casora-bal:t#1*/'), 'the view carries the measuring mark');
  // The measurement colBalance asks for: the left fixed parts, then the two right items.
  const box = (px) => ({ getBoundingClientRect: () => ({ height: px }) });
  const root = { querySelectorAll: (q) => (q === '[data-ct-h]' ? [box(300), box(200)] : [box(110), box(400)]) };
  assert.deepEqual(reg.measure(root), { head: 518, items: [110, 400], gap: 18, tail: 0 });
  assert.equal(reg.measure({ querySelectorAll: () => [] }), null, 'nothing to measure');
  reg.apply({ k: 1, one: false }, root);

  // Rule A (colBalance moved the first item): Goedkoopst joins the left column, the order stays.
  CB.plan = { k: 1, one: false };
  [l, r] = split2(html(three));
  assert.ok(l.includes(G) && !l.includes(N) && r.includes(N) && !r.includes(G), 'Goedkoopst under the head, In de buurt right');
  assert.ok(at(l, A) < at(l, G), 'reading order kept');

  // Rule B (colBalance: one column): everything in one column.
  CB.plan = { k: 0, one: true };
  h = html(three);
  assert.ok(!h.includes('class="ct-r"') && h.includes(A) && h.includes(G) && h.includes(N), 'one column');
  CB.plan = { k: 0, one: false };

  // Phone: the handbook order, no two columns.
  h = html(three, false, 393);
  assert.ok(!h.includes('class="ct-r"'));
  assert.ok(at(h, M) < at(h, A) && at(h, A) < at(h, G) && at(h, G) < at(h, N), 'map, Aanbeveling, Goedkoopst, In de buurt');
  assert.ok(!h.slice(0, at(h, M)).includes('<label>'), 'no heading over the Stage');

  // Learning phase: the hint is the Aanbeveling, the head stays map + hint.
  [l, r] = split2(html(three, true, 900, { learn_days_left: 5 }));
  assert.ok(l.includes(M) && l.includes(A) && r.includes(G), 'learning: same split');
  // No day curve and no tip: the head is the map alone.
  [l, r] = split2(html(three, true, 900, { typical: null, low: null }));
  assert.ok(l.includes(M) && !l.includes(A) && r.includes(G));
}

console.log('ok tanken_stage');
