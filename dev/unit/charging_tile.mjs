// @deckt: custom_components/casora/scripts/local/45-charging.js#_casoraCharge
// @deckt: custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES
// @deckt: custom_components/casora/panel/casora-panel.js#tileStateWord
// #375: the chargers nearby as a tile of their own, without any car: offered in the Studio, its line in every state, when
// it asks Casora (once, then after hours, later after an error), and its popup: the car popup's page around home.
// All chargers and places invented.   node dev/unit/charging_tile.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
// The sort segment (Nächste / Schnellste / Kostenlos): an opening row for a finger, nothing sent.
assert.ok(read('custom_components/casora/scripts/local/45-charging.js').includes("attrs: { 'data-casora-charge-f': x[0], 'data-casora-open': '' }"), 'the charging sort segment is an opening row');
const SRC = read('custom_components/casora/scripts/local/45-charging.js');
const TIME = read('custom_components/casora/scripts/casora-time.js');
const station = (n, d, kw) => ({ n, op: 'Testladenetz', a: 'Teststraße 1', lat: 50, lng: 8, d, x: d, y: 0, kw, ac: kw < 50, dc: kw >= 50, hpc: false, points: 2, free: false });
const LIST = { ready: true, origin: 'home', radius: 10, updated: '2026-12-01T12:05:00+00:00', error: null, stations: [station('Rathaus', 0.4, 22), station('Autohof', 4.6, 300)] };

// The module with a faked Casora: answers[type] is the result, or an Error for a failed call.
function load(answers, config = {}) {
  const s = { calls: [], timers: [], kicks: 0, now: Date.parse('2026-12-01T12:10:00Z') };
  const hass = { states: {}, entities: {}, locale: { language: 'de', time_zone: 'server', time_format: '24' }, config: { time_zone: 'Asia/Tokyo' }, ...config,
    callWS: (m) => { s.calls.push(m); const a = answers[m.type.split('/').pop()];
      return { then: (ok, bad) => { if (a === undefined) return; if (a instanceof Error) bad(a); else ok(a); } }; } };
  const w = { navigator: {}, innerWidth: 1200, casoraKickAll: (reason, f) => {
    s.kicks += 1;
    assert.ok(f({ _config: { state_display: '[[[ window._casoraCharge ]]]' } }) && !f({ _config: { state_display: 'x' } }) && !f({}), 'only the charger tiles redraw');
  } };
  w._casoraUI = { tokens: {}, line: (a, r) => `<line>${[a].concat(r || []).join('|')}</line>`, label: (x) => `<label>${x}</label>`,
    group: (rows) => rows.map((r) => `<row>${r.label}|${r.sub}</row>`).join(''), segments: () => '<seg/>', stage: (t, o) => `<stage ${t}>${o.empty.text}</stage>` };
  w._casoraHH = { pageCard: (watch, code, ent) => ({ watch, code, ent }) };
  w._casoraCar = { read: () => { throw new Error('the tile must not read a car'); }, map: () => { throw new Error('the tile must not look for a car'); } };
  class D extends Date { constructor(...a) { super(...(a.length ? a : [s.now])); } static now() { return s.now; } }
  const doc = { querySelector: () => ({ hass }) };
  new Function('window', 'document', 'Date', TIME)(w, doc, D);
  new Function('window', 'document', 'Date', 'setTimeout', SRC)(w, doc, D, (f, ms) => { s.timers.push(ms); });
  return { X: w._casoraCharge, s, w, answers, lists: () => s.calls.filter((c) => c.type === 'casora/charging/list') };
}
const HOUR = 3600000;

// ── 1) The line in every state ──
{
  const { X, s, lists } = load({ ready: { ready: true }, list: LIST });
  assert.equal(X.tile(), '2 in der Nähe', 'the number of chargers nearby');
  assert.deepEqual(lists(), [{ type: 'casora/charging/list' }], 'asked without a car');
  assert.ok(s.kicks >= 1, 'the answer redraws the tile (it has no entity)');
  for (let i = 0; i < 20; i++) { s.now += 60000; X.tile(); }
  assert.equal(lists().length, 1, 'no polling: every redraw reads what is loaded');
  s.now += 6 * HOUR;
  X.tile();
  assert.equal(lists().length, 2, 'asked again after six hours');
}
assert.equal(load({ ready: { ready: true }, list: { ...LIST, stations: [] } }).X.tile(), 'Keine in der Nähe');
assert.equal(load({ ready: { ready: true } }).X.tile(), 'Wird geladen', 'no answer yet');
{
  const { X, s, answers, lists } = load({ ready: { ready: false } });
  assert.equal(X.tile(), 'Nicht eingerichtet', 'no key');
  assert.equal(lists().length, 0, 'without a key no list is asked for');
  answers.ready = { ready: true }; answers.list = LIST; s.now += 61000;
  assert.equal(X.tile(), '2 in der Nähe', 'a key entered meanwhile counts without a reload');
}
{
  const { X } = load({ ready: new Error('down') });
  assert.equal(X.tile(), 'Nicht verfügbar', 'Casora does not answer: not „not set up“');
  assert.equal(X.item('car', {}), null, 'and no row in the car popup, as before');
}

// ── 2) Errors: said on the tile, asked again later and not at every redraw ──
for (const [code, text, wait] of [['net', 'Nicht verfügbar', 5 * 60000], ['timeout', 'Nicht verfügbar', 5 * 60000], ['key', 'Nicht verfügbar', HOUR],
  ['limit', 'Nicht verfügbar', HOUR], ['location', 'Kein Standort', HOUR], ['wait', 'Wird geladen', 12000]]) {
  const { X, s, answers, lists } = load({ ready: { ready: true }, list: { ...LIST, stations: [], error: code } });
  assert.equal(X.tile(), text, code);
  s.now += wait - 1000; X.tile();
  assert.equal(lists().length, 1, code + ': not asked again too early');
  answers.list = LIST; s.now += 1000;
  assert.equal(X.tile(), '2 in der Nähe', code + ': asked again after a while');
  assert.deepEqual(s.timers, code === 'wait' ? [12500] : [], code + ': only „wait“ asks for a redraw of its own');
}
{
  const { X, s, answers } = load({ ready: { ready: true }, list: LIST });
  X.tile(); s.now += 7 * HOUR; answers.list = new Error('gone');
  assert.equal(X.tile(), '2 in der Nähe', 'a failed refresh keeps the last number');
}

// ── 3) The popup: the same page as in the car popup, around home, no battery advice, no car read ──
{
  const { X, lists } = load({ ready: { ready: true }, list: LIST });
  const card = X.popup();
  assert.equal(lists().length, 1, 'opening asks Casora, whose cache decides');
  const html = new Function('window', card.code)({ _casoraCharge: X });
  assert.match(html, /data-casora-charge-box="~home"/, 'the shared page with its switch and list');
  assert.match(html, /<line>ab 0,4 km\|2 Ladesäulen\|Rund um Zuhause\|10 km<\/line>/);
  assert.match(html, /<row>Rathaus\|/);
  assert.ok(/>Nächster Schnelllader<.*>Autohof<.*>4,6\u00a0km · 300\u00a0kW</s.test(html) && !/Akku|ch-scale/.test(html), 'without a battery the card names the nearest fast charger');
  assert.deepEqual({ ...X.advice({ soc: null, nearest: LIST.stations[0] }) }, { tone: 'neutral', eyebrow: 'Nächste Ladesäule', title: 'Rathaus', text: '0,4\u00a0km · 22\u00a0kW' }, 'no fast charger: the nearest one');
  assert.match(html, /Stand 21:05/, 'the time in the Display zone (Tokyo), not the device zone');
}
{
  const { X, w } = load({ ready: { ready: false }, list: { ...LIST, ready: false, stations: [] } });
  const html = new Function('window', X.popup().code)(w);
  assert.ok(html.includes('<line>Nicht eingerichtet</line>') && html.includes('<stage status>Einstellen im Studio → Ladesäulen in der Nähe</stage>'), 'no key: the way to set it up');
}
{
  const { X, w } = load({ ready: { ready: true }, list: { ...LIST, stations: [], error: 'location' } });
  const html = new Function('window', X.popup().code)(w);
  assert.ok(html.includes('In Home Assistant ist kein Standort für Zuhause eingestellt'), 'no location: said so');
}
{
  const { X, w, answers } = load({ ready: { ready: true }, list: { ...LIST, stations: [], error: 'key' } });
  X.tile();
  answers.list = { ...LIST, stations: [], error: 'wait' };
  assert.ok(new Function('window', X.popup().code)(w).includes('Open Charge Map nimmt den Schlüssel nicht an'), 'a tap seconds after the failed request still names the reason');
}
{
  const { X, w } = load({ ready: { ready: true }, list: new Error('x') });
  assert.ok(new Function('window', X.popup().code)(w).includes('Ladesäulen gerade nicht abrufbar'), 'service error');
}

// ── 4) Studio and template ──
globalThis.window = globalThis;
const typesSrc = read('custom_components/casora/panel/casora-panel-types.js');
new Function(typesSrc.slice(0, typesSrc.indexOf('// Symbole, die Casora mitliefert')))();
const TYPE = window.CASORA_TILE_TYPES.find((t) => t.id === 'casora_charging');
assert.ok(TYPE && TYPE.noEntity && !TYPE.hidden && !TYPE.onlyIf && TYPE.template === 'casora_charging', 'offered to everyone, no entity, no car');
const panel = read('custom_components/casora/panel/casora-panel.js');
assert.ok(/const HOUSE_WIDE_TILES = new Set\(\[[^\]]*"casora_charging"/.test(panel), 'whole house: never „Fits <room>“');
const a = panel.indexOf('const tileStateWord = (kind, tile, ent, states, hass, settings) => {');
const word = new Function('window', panel.slice(a, panel.indexOf('\n};', a) + 3) + '\nreturn tileStateWord;');
assert.equal(word({ _casoraCharge: { tile: () => '2 in der Nähe' } })('casora_charging', { variables: {} }, undefined, {}, {}, {}), '2 in der Nähe');
assert.equal(word({})('casora_charging', { variables: {} }, undefined, {}, {}, {}), 'Chargers nearby', 'module not there yet');
const T = JSON.parse(read('dashboards/casora/button_card_templates.json'));
const tile = T.casora_charging, pop = T.casora_popup_charging.tap_action.casora_popup;
assert.equal(tile.hold_action.action, 'none', 'no entity: no more-info');
assert.ok(fs.existsSync(new URL('../../custom_components/casora/assets/icons/' + tile.variables.icon + '.svg', import.meta.url)), 'its symbol ships with Casora');
assert.equal(pop.gear, 'charging', 'the gear leads to the charger settings');
assert.equal(pop.variant, 'v3');
const face = new Function('window', tile.state_display.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, ''));
assert.equal(face({ casoraStateFit: (t) => t }), 'Ladesäulen', 'Studio preview without the module');
assert.equal(face({ casoraStateFit: (t) => t, _casoraCharge: { tile: () => '3 in der Nähe' } }), '3 in der Nähe');
for (const l of ['en', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt', 'sk']) {
  const P = JSON.parse(read(`custom_components/casora/translations/dashboard/phrases/${l}.json`));
  for (const k of ['Nicht eingerichtet', 'Kein Standort', 'Keine in der Nähe', 'Nicht verfügbar', 'Wird geladen', 'Ladesäulen', 'Einstellen im Studio → Ladesäulen in der Nähe',
    'In Home Assistant ist kein Standort für Zuhause eingestellt']) assert.ok(P.exact[k], `${l}: ${k}`);
  assert.ok(P.patterns.some((p) => new RegExp(p[0]).test('12 in der Nähe')), `${l}: the number`);
}
for (const l of ['de', 'es', 'fr', 'it', 'nb', 'nl', 'pl', 'pt', 'sk']) {
  const P = JSON.parse(read(`custom_components/casora/translations/panel/${l}.json`)).exact;
  assert.ok(P[TYPE.label] && P[TYPE.addDesc], `${l}: name and description in Add tile`);
}
console.log('charging_tile: ok');
