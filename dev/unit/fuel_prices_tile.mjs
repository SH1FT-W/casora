// @deckt: custom_components/casora/panel/casora-panel-types.js#CASORA_TILE_TYPES
// @deckt: custom_components/casora/panel/casora-panel-settings.js
// @deckt: custom_components/casora/panel/casora-panel.js#tileStateWord
// @deckt: custom_components/casora/scripts/local/12-tanken-zuhause.js#_casoraFuelPrices
// @deckt: custom_components/casora/scripts/local/12-tanken.js#K.open,K.pick,picksHtml,K.price
// Fuel prices tile (Home fuel types, one to three): offered in "Add tile" only with a Home fuel type sensor, whole-house tile,
// the tile face, the empty states and the popup. Static, no browser:
//   node dev/unit/fuel_prices_tile.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadSaverClock } from './lib/core_clock.mjs';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
// A Home fuel type sensor as HA states it: attributes over the defaults, top-level fields (state) over the defaults.
const homeSensor = (attrs = {}, top = {}, fuel = 'e10') => ({ entity_id: `sensor.casora_tanken_zuhause_${fuel}`, state: '1.749',
  attributes: { fuel, origin: 'home', source: 'fuel_prices', stations: [], typical: null, learn_days_left: 0, updated: null, ...attrs }, ...top });
const carSensor = { entity_id: 'sensor.casora_tanken_auto_e10', state: '1.7', attributes: { fuel: 'e10', origin: 'car', car_device_id: 'CAR1' } };

// ── 1) Add tile: offered only with a Home fuel type sensor, whole-house ─────────────────────────
globalThis.window = globalThis;
loadSaverClock(window);
const typesSrc = read('custom_components/casora/panel/casora-panel-types.js');
new Function(typesSrc.slice(0, typesSrc.indexOf('// Symbole, die Casora mitliefert')))();
const TYPE = window.CASORA_TILE_TYPES.find((t) => t.id === 'casora_fuel_prices');
assert.ok(TYPE, 'Fuel prices is a tile type');
assert.equal(TYPE.template, 'casora_fuel_prices');
assert.ok(TYPE.noEntity, 'no entity of its own: whole-house tile');
assert.ok(!TYPE.hidden, 'not hidden');
const states = (...list) => Object.fromEntries(list.map((s) => [s.entity_id, s]));
assert.equal(TYPE.onlyIf({ states: {} }), false, 'not offered without a Home fuel type sensor');
assert.equal(TYPE.onlyIf({ states: states(carSensor) }), false, 'a car sensor is no Home fuel type');
assert.equal(TYPE.onlyIf({ states: states(homeSensor()) }), true, 'offered with a Home fuel type sensor');
const panel = read('custom_components/casora/panel/casora-panel.js');
assert.ok(/const HOUSE_WIDE_TILES = new Set\(\[[^\]]*"casora_fuel_prices"/.test(panel), 'not offered as "Fits <room>"');

// ── 2) Tile face: one line "1,74 € · E10"; "–" without an open station; the empty states (no Home fuel type, no source) ─────
const MODULE = 'custom_components/casora/scripts/local/12-tanken-zuhause.js';
const tileSrc = read(MODULE);
// The tile formats prices with the one shared Tanken format (12-tanken.js), so the real module is loaded first.
globalThis.document = { querySelector: () => null, addEventListener() {} };
new Function(read('custom_components/casora/scripts/local/12-tanken.js'))();
assert.equal(typeof window._casoraTank.price, 'function', 'the Tanken module exports its price format');
assert.ok(!/toLocaleString/.test(tileSrc), 'the tile has no price format of its own');
const load = (env) => {
  delete globalThis._casoraFuelPrices;
  Object.assign(globalThis, env);
  new Function(tileSrc)();
  return window._casoraFuelPrices;
};
const withStates = (...list) => states(...list);
const F = load({ _casoraUI: { stage: (type, o) => `[${type}] ${o.empty ? o.empty.text : o.text}` } });
assert.ok(F, 'the Fuel prices module sets window._casoraFuelPrices');
assert.equal(F.tile({}), 'Kein Kraftstoff gewählt', 'no Home fuel type: the tile line');
assert.equal(F.tile(withStates(homeSensor({ source: null }))), 'Keine Preisquelle', 'no price source: the tile line');
assert.equal(F.tile(withStates(homeSensor({}, { state: '1.742' }))), '1,742 € · E10', 'one line, source fuel_prices: price with 3 decimals, fuel');
assert.equal(F.tile(withStates(homeSensor({ source: 'key' }, { state: '1.749' }))), '1,75 € · E10', 'Tankerkönig key: 2 decimals');
assert.equal(F.tile(withStates(homeSensor({ source: 'integration' }, { state: '1.749' }))), '1,75 € · E10', 'Tankerkönig integration: 2 decimals');
assert.equal(F.tile(withStates(homeSensor({}, { state: 'unknown' }))), '– · E10', 'no open station: a dash');
// HA start: the sensor is unavailable with no attributes yet. That is not "no source": the tile says what other tiles say.
const starting = { entity_id: 'sensor.casora_tanken_zuhause_e10', state: 'unavailable', attributes: {} };
assert.equal(F.tile(states(starting)), 'Nicht verfügbar', 'unavailable at start: the unavailable wording, not row 7');
assert.equal(F.tile(withStates(homeSensor({}, { state: '1.742' }, 'diesel'))), '1,742 € · Diesel', 'diesel label');

// ── 3) Popup: the empty states as a stage (rows 6, 7 and 8); a sensor opens the Tanken view into the popup ──────
const STAGE = (type, o) => `[${type}] ${o.empty.text}`;
const drawn = [];
const popEl = { hasAttribute: (a) => a === 'open', shadowRoot: { querySelector: (q) => (q === '.header-title' ? { textContent: 'Brandstofprijzen' } : null) } };
const FP = load({ _casoraUI: { stage: STAGE }, casoraPopup: { element: popEl },
  _casoraTank: { active: () => false, open: (sid, pop, car, title) => { drawn.push([sid, pop, car, title]); return true; } } });
const ROW8 = 'Einstellen im Studio → Tanken';
// The head already shows the state word (the tile's line); the stage carries the set-up line only: nothing doubled.
assert.equal(FP.body({}, {}), '[status] Einstellen im Studio → Tanken', 'no Home fuel type: the stage shows the set-up line only');
assert.equal(FP.body(withStates(homeSensor({ source: null })), {}), '[status] Einstellen im Studio → Tanken', 'no price source: the same stage');
const placeholder = FP.body(withStates(homeSensor()), {});
assert.ok(placeholder.length > 0 && !placeholder.includes('[status]'), 'a sensor gives the view, never an empty popup');
await new Promise((r) => setTimeout(r, 5));
assert.equal(drawn.length, 1, 'the Tanken view opens once into the popup');
assert.equal(drawn[0][0], 'sensor.casora_tanken_zuhause_e10', 'the view gets the Home fuel type sensor');
assert.equal(drawn[0][1], popEl, 'into the open popup');
assert.equal(drawn[0][2], null, 'no car getter: the view has no tank level, so no "tank low" tip');
assert.equal(drawn[0][3], 'Brandstofprijzen', 'the view keeps the popup title, not the literal "Tanken"');
assert.ok(FP.body(states({ entity_id: 'sensor.casora_tanken_zuhause_e10', state: 'unavailable', attributes: {} }), {}).includes('casora-fuel-view'),
  'unavailable at start: the view opens (its own waiting text), no set-up stage');
const card = FP.popup(withStates(homeSensor()), {}, {});
assert.equal(card.type, 'custom:button-card', 'the popup is a card');
assert.ok(card.custom_fields.b.includes('_casoraFuelPrices.body('), 'the card draws the body');

// ── 5) Add tile: the description under the name, in the panel's languages; wiring in the Studio ─────────────────
assert.equal(TYPE.addDesc, 'Cheapest price nearby', 'the "Add tile" description');
const PANEL = (l) => JSON.parse(read(`custom_components/casora/translations/panel/${l}.json`)).exact;
assert.equal(PANEL('de')['Cheapest price nearby'], 'Günstigster Preis in der Nähe', 'German: as in the ticket');
assert.equal(PANEL('nl')['Cheapest price nearby'], 'Laagste prijs in de buurt', 'Dutch: as in the ticket');
for (const l of ['es', 'fr', 'it', 'nb', 'pl', 'pt']) assert.ok(PANEL(l)['Cheapest price nearby'], `${l}: the description is translated`);
assert.ok(/addDesc: t\.addDesc/.test(panel) || /desc: t\.addDesc/.test(panel), 'the Add tile entry carries the description');
assert.ok(/t\.textContent = item\.label;\s*\n\s*if \(item\.desc\)/.test(panel), 'the menu draws the description under the label');
assert.ok(/\.combo-desc\s*\{/.test(panel), 'the description has its style');

// ── 4) The tip for a Home fuel type never says "tank low": the view gets no tank level (the car's values stay out) ──
const TANKEN = read('custom_components/casora/scripts/local/12-tanken.js');
const el = (over = {}) => Object.assign({ children: [], style: {}, dataset: {}, classList: { contains: () => false }, hidden: false,
  className: '', innerHTML: '', textContent: '', isConnected: true, scrollTop: 0, offsetWidth: 0, offsetHeight: 0, offsetLeft: 0,
  offsetTop: 0, appendChild(c) { this.children.push(c); return c; }, remove() {}, setAttribute() {}, getAttribute: () => null,
  removeAttribute() {}, toggleAttribute() {}, hasAttribute: () => false, addEventListener() {}, querySelector: () => null,
  querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) }, over);
const ha = { hass: { entities: {}, locale: { language: 'de' }, states: {} } };
Object.assign(globalThis, { document: Object.assign({ querySelector: () => ha, createElement: () => el(), addEventListener() {} }, {}),
  addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0, innerWidth: 800,
  MutationObserver: class { observe() {} disconnect() {} }, casoraPopup: undefined, _casoraCar: undefined,
  _casoraUI: { line: (a) => `<line>${a}</line>`, label: (x) => `<label>${x}</label>`, group: () => '<group/>', segments: () => '<seg/>', tokens: {} } });
delete globalThis._casoraTank;
new Function(TANKEN)();
const KT = window._casoraTank;
const HSTATE = { entity_id: 'sensor.casora_tanken_zuhause_e10', state: '1.742', last_updated: '2026-12-01T10:00:00+00:00',
  attributes: { fuel: 'e10', origin: 'home', source: 'fuel_prices', typical: null, learn_days_left: 0, updated: null, low: 1.6, high: 1.9,
    center: [54.3, 10.0], stations: [{ n: 'Tank A', b: 'Aral', p: 1.742, o: true, d: 1.2, x: 0.5, y: 0.5, lat: 54.31, lng: 10.01 }] } };
const home = { [HSTATE.entity_id]: HSTATE };
const pricesOnly = KT.viewHtml(HSTATE.entity_id, home, 'guenstig', false, 0, {});
// source fuel_prices: 2 decimals here, 3 once the view's three-decimals rule for the Fuel Prices integration is in; both are right.
assert.match(pricesOnly, /ab (1,74|1,742) €/, 'the view shows the price of the Home fuel type');
assert.ok(!pricesOnly.includes('Tank knapp') && !pricesOnly.includes('Tank fast leer'), 'no tank verdict for a Home fuel type');
const withCar = KT.viewHtml(HSTATE.entity_id, home, 'guenstig', false, 0, { tank: 10, range: 40 });
assert.ok(withCar.includes('Tank knapp'), 'the same view with a tank level does say so (the check is not empty)');

// ── 5b) The view's popup title: the Fuel prices popup keeps its own; the car's popup still says "Tanken" ─────────
const popFor = (title) => {
  const parts = { '.content .container': el(), '.header-close': el(), '.surface': el(), '.header-title': el({ textContent: title }), '.content': el() };
  return { shadowRoot: { querySelector: (q) => parts[q] || null }, parts, hasAttribute: (a) => a === 'open', toggleAttribute() {},
    style: { getPropertyValue: () => '', removeProperty() {}, setProperty() {} } };
};
const own = popFor('Brandstofprijzen');
assert.equal(KT.open(HSTATE.entity_id, own, null, 'Brandstofprijzen'), true, 'the view opens into the Fuel prices popup');
assert.equal(own.parts['.header-title'].textContent, 'Brandstofprijzen', 'the view keeps the popup title');
KT.leave(true);
const car = popFor('Auto');
assert.equal(KT.open(HSTATE.entity_id, car, null), true);
assert.equal(car.parts['.header-title'].textContent, 'Tanken', 'the car path still says Tanken');
KT.leave(true);


// ── 6) Tile name and popup title: one new phrase, row 1 in all nine languages; the car's "Tanken" stays ─────────
const PHRASES = (l) => JSON.parse(read(`custom_components/casora/translations/dashboard/phrases/${l}.json`)).exact;
assert.equal(PHRASES('de')['Tankpreise'], 'Tankpreise', 'German: the source key');
assert.equal(PHRASES('en')['Tankpreise'], 'Fuel prices', 'English: row 1');
assert.equal(PHRASES('nl')['Tankpreise'], 'Tanken', 'Dutch: shorter than row 1 (Brandstofprijzen broke mid-word in the popup title at 375 px); the car popup says Tanken too');
for (const l of ['es', 'fr', 'it', 'nb', 'pl', 'pt']) assert.ok(PHRASES(l)['Tankpreise'], `${l}: the tile name is translated`);
assert.equal(PHRASES('de')['Fuel prices'], undefined, 'no English-key entry for the tile name');
assert.equal(PHRASES('en')['Tanken'], 'Fuel', 'the car popup phrase is unchanged');
const TPL = JSON.parse(read('dashboards/casora/button_card_templates.json'));
assert.equal(TPL.casora_fuel_prices.variables.casora_default_name, 'Tankpreise', 'the tile default name');
assert.ok(TPL.casora_popup_fuel_prices.tap_action.casora_popup.title.includes("'Tankpreise'"), 'the popup title default');
assert.ok(TPL.casora_fuel_prices.state_display.includes("fit('Tankpreise')"), 'the Studio preview fallback');
// The Add-tile label: its own panel key (the page "Fuel prices" keeps its name), German Tankpreise, en and nl as before.
assert.equal(TYPE.label, 'Fuel prices tile', 'the Add-tile label key');
assert.equal(PANEL('de')[TYPE.label], 'Tankpreise', 'German Add-tile label');
assert.equal(PANEL('en')[TYPE.label], 'Fuel prices', 'English Add-tile label');
assert.equal(PANEL('nl')[TYPE.label], 'Tanken', 'Dutch Add-tile label (Tanken everywhere the tile is named)');
assert.equal(PANEL('de')['Fuel prices'], 'Tanken', 'the Studio page keeps its name');



// ── 7) Hold: the tile has no entity, so a long press must not open Home Assistant's (empty) more-info dialog ──────
{
  const hold = TPL.casora_fuel_prices.hold_action;
  const act = hold ? (hold.action || '') : '';
  assert.ok(!/more-info/.test(act), 'the hold action is not more-info (no entity to show)');
}


// ── 8) The Add-tile description is a Studio text (panel files only); no dashboard phrase carries it ─────────────
for (const l of ['de', 'en', 'nl', 'es', 'fr', 'it', 'nb', 'pl', 'pt']) {
  assert.equal(PHRASES(l)['Günstigster Preis in der Nähe'], undefined, `${l}: no unused dashboard phrase`);
}

// ── 9) Two or three Home fuel types: one chip per type in the order E5, E10, Diesel; "–" for no open station ──────
{
  const live = load({ _casoraUI: { stage: STAGE } });
  // Inserted in a scrambled order: the tile's order is E5, E10, Diesel (the Studio switches), never HA's.
  const three = states(homeSensor({}, { state: '1.642' }, 'diesel'), homeSensor({}, { state: '1.742' }, 'e10'), homeSensor({}, { state: '1.792' }, 'e5'));
  assert.equal(live.tile(three), 'E5 1,792 € · E10 1,742 € · Diesel 1,642 €', 'three types: chips in the fixed order, source fuel_prices: 3 decimals');
  assert.equal(live.tile(states(homeSensor({}, { state: '1.742' }, 'diesel'), homeSensor({}, { state: '1.792' }, 'e5'))), 'E5 1,792 € · Diesel 1,742 €', 'two types: only the switched-on ones');
  assert.equal(live.tile(states(homeSensor({ source: 'key' }, { state: '1.749' }, 'e10'), homeSensor({ source: 'key' }, { state: '1.639' }, 'diesel'))),
    'E10 1,75 € · Diesel 1,64 €', 'Tankerkönig: 2 decimals');
  assert.equal(live.tile(states(homeSensor({}, { state: 'unknown' }, 'e10'), homeSensor({}, { state: '1.642' }, 'diesel'))), 'E10 – · Diesel 1,642 €', 'a type with no open station shows a dash');
  assert.equal(live.tile(states(homeSensor({}, { state: 'unknown' }, 'e10'), homeSensor({}, { state: 'unknown' }, 'diesel'))), 'E10 – · Diesel –', 'no open station at all: dashes, the types stay');
  assert.equal(live.tile(states(homeSensor({ source: null }, {}, 'e10'), homeSensor({ source: null }, {}, 'diesel'))), 'Keine Preisquelle', 'no price source: the same line as for one type');
  const gone = { state: 'unavailable', attributes: {} };
  assert.equal(live.tile(states({ entity_id: 'sensor.casora_tanken_zuhause_e10', ...gone }, { entity_id: 'sensor.casora_tanken_zuhause_diesel', ...gone })), 'Nicht verfügbar', 'all unavailable at start');
  assert.equal(live.tile(states({ entity_id: 'sensor.casora_tanken_zuhause_e10', ...gone }, homeSensor({}, { state: '1.642' }, 'diesel'))), 'E10 – · Diesel 1,642 €', 'one type still unavailable (no attributes yet): its label comes from its entity id');
  // The lookup is by the standard id, but the label must not slice an id that differs: the attribute wins when it is there.
  const renamed = { 'sensor.casora_tanken_zuhause_e5': homeSensor({}, { entity_id: 'sensor.my_own_name' }, 'e5') };
  assert.equal(live.tile({ ...renamed, ...states(homeSensor({}, { state: '1.642' }, 'diesel')) }), 'E5 1,749 € · Diesel 1,642 €', 'a sensor whose id differs keeps its label from the fuel attribute');
  assert.equal(live.tile(states(carSensor, homeSensor({}, { state: '1.742' }, 'e10'), homeSensor({}, { state: '1.642' }, 'diesel'))), 'E10 1,742 € · Diesel 1,642 €', 'a car sensor is never a chip');
  assert.equal(live.tile(withStates(homeSensor({}, { state: '1.742' }))), '1,742 € · E10', 'one type: the one-line face is unchanged');

  // ── 10) The count fallback: the cheapest open price, its fuel and "+" for the other types ──
  assert.equal(live.tileShort(three), '1,642 € · Diesel +2', 'three types: cheapest price, fuel, +2');
  assert.equal(live.tileShort(states(homeSensor({}, { state: '1.742' }, 'e10'), homeSensor({}, { state: '1.792' }, 'e5'))), '1,742 € · E10 +1', 'two types: +1');
  assert.equal(live.tileShort(states(homeSensor({}, { state: 'unknown' }, 'e10'), homeSensor({}, { state: '1.742' }, 'diesel'))), '1,742 € · Diesel +1', 'a dash never counts as the cheapest');
  assert.equal(live.tileShort(states(homeSensor({}, { state: 'unknown' }, 'e5'), homeSensor({}, { state: 'unknown' }, 'diesel'))), '– · E5 +1', 'no price at all: a dash for the first type');
  assert.equal(live.tileShort(withStates(homeSensor({}, { state: '1.742' }))), '', 'one type: no short form, nothing to count');
  assert.equal(live.tileShort(states(homeSensor({ source: null }, {}, 'e10'), homeSensor({ source: null }, {}, 'diesel'))), '', 'no price source: no short form, the tile keeps its own words');
  assert.equal(live.tileShort(states({ entity_id: 'sensor.casora_tanken_zuhause_e10', ...gone }, { entity_id: 'sensor.casora_tanken_zuhause_diesel', ...gone })), '', 'all unavailable: no short form');
  assert.equal(live.tileShort({}), '', 'no Home fuel type: no short form');
  // The template hands both forms to casoraStateFit (it measures and picks one; its counter pill is tested in statefit_counter_pill.mjs).
  const code = TPL.casora_fuel_prices.state_display.replace(/^\s*\[\[\[/, '').replace(/\]\]\]\s*$/, '');
  const calls = [];
  globalThis.window = globalThis;
  globalThis.casoraStateFit = (t, w, alt) => { calls.push([t, alt]); return t; };
  new Function('states', code)(three);
  assert.deepEqual(calls[0], ['E5 1,792 € · E10 1,742 € · Diesel 1,642 €', '1,642 € · Diesel +2'], 'the tile passes the chips and the count form');
  delete globalThis.casoraStateFit;

  // ── 11) The popup: a Schnellwahl above the Tanken view with 2+ types, in the same order, starting on the first ──
  const opened = [];
  const FQ = load({ _casoraUI: { stage: STAGE }, casoraPopup: { element: popEl },
    _casoraTank: Object.assign({}, window._casoraTank, { active: () => false, open: (sid, pop, car, title, picks) => { opened.push({ sid, picks }); return true; } }) });
  FQ.body(three, {});
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(opened.length, 1);
  assert.equal(opened[0].sid, 'sensor.casora_tanken_zuhause_e5', 'the view starts on the first type in the order E5, E10, Diesel');
  assert.deepEqual(opened[0].picks, [{ sid: 'sensor.casora_tanken_zuhause_e5', text: 'E5' }, { sid: 'sensor.casora_tanken_zuhause_e10', text: 'E10' },
    { sid: 'sensor.casora_tanken_zuhause_diesel', text: 'Diesel' }], 'the Schnellwahl lists the Home fuel types in that order');
  opened.length = 0;
  FQ.body(withStates(homeSensor()), {});
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(opened[0].picks, null, 'one type: no Schnellwahl');
}

{
  // The Tanken view with picks: the Schnellwahl on top, a tap switches the view at once; the car path draws no Schnellwahl.
  delete globalThis._casoraTank;
  new Function(TANKEN)();
  const K2 = window._casoraTank;
  const mk = (fuel, p) => ({ entity_id: `sensor.casora_tanken_zuhause_${fuel}`, state: String(p), last_updated: '2026-12-01T10:00:00+00:00',
    attributes: { fuel, origin: 'home', source: 'fuel_prices', typical: null, learn_days_left: 0, updated: null, low: 1.5, high: 1.9,
      center: [54.3, 10.0], stations: [{ n: 'Tank A', b: 'Aral', p, o: true, d: 1.2, x: 0.5, y: 0.5, lat: 54.31, lng: 10.01 }] } });
  const E5 = mk('e5', 1.792), DI = mk('diesel', 1.642);
  ha.hass.states = { [E5.entity_id]: E5, [DI.entity_id]: DI };
  window._casoraUI = { line: (a) => `<line>${a}</line>`, label: (x) => `<label>${x}</label>`, group: () => '<group/>', segments: () => '<seg/>', tokens: {} };
  window._casoraUI.quick = (items) => '<quick>' + items.map((i) => `${i.active ? '*' : ''}${i.text}|${i.sub}|${i.attrs['data-casora-pick']}`).join(',') + '</quick>';
  const parts = { '.content .container': el(), '.header-close': el(), '.surface': el(), '.header-title': el({ textContent: 'Brandstofprijzen' }), '.content': el() };
  const pop = { shadowRoot: { querySelector: (q) => parts[q] || null }, hasAttribute: (a) => a === 'open', toggleAttribute() {},
    style: { getPropertyValue: () => '', removeProperty() {}, setProperty() {} } };
  const picks = [{ sid: E5.entity_id, text: 'E5' }, { sid: DI.entity_id, text: 'Diesel' }];
  assert.equal(K2.open(E5.entity_id, pop, null, 'Brandstofprijzen', picks), true);
  const box = parts['.content .container'].children[0].children[0];
  assert.ok(box.innerHTML.startsWith('<quick>*E5|1,792 €|' + E5.entity_id + ',Diesel|1,642 €|' + DI.entity_id + '</quick>'), 'the Schnellwahl stands first, E5 is chosen');
  assert.ok(box.innerHTML.includes('ab 1,792 €') && !box.innerHTML.includes('ab 1,642 €'), 'the view shows the first type');
  K2.pick(DI.entity_id);
  assert.ok(box.innerHTML.includes('<quick>E5|1,792 €|' + E5.entity_id + ',*Diesel|'), 'the tap moves the choice');
  assert.ok(box.innerHTML.includes('ab 1,642 €') && !box.innerHTML.includes('ab 1,792 €'), 'the view switched at once');
  K2.pick('sensor.not_in_the_picks');
  assert.ok(box.innerHTML.includes('ab 1,642 €'), 'an id outside the picks changes nothing');
  K2.leave(true);
  assert.equal(K2.open(E5.entity_id, pop, null, 'Brandstofprijzen'), true);
  const kids = parts['.content .container'].children;
  assert.ok(kids[kids.length - 1].children[0].innerHTML.includes('ab 1,792 €') && !kids[kids.length - 1].children[0].innerHTML.includes('<quick>'), 'no picks: no Schnellwahl (the car path)');
  K2.leave(true);
}

// ── 12) Studio → Fuel prices → Nearby: a switch per type (E5, E10, Diesel), all off by default, a draft saved with "Save settings" ──
{
  const SETTINGS = read('custom_components/casora/panel/casora-panel-settings.js');
  assert.match(SETTINGS, /const HOME_FUELS = \["e5", "e10", "diesel"\]/, 'the Nearby switches are E5, E10, Diesel, in that order');
  assert.ok(/home: r\.home_fuels \|\| \[\]/.test(SETTINGS), 'nothing is on until the saved list says so (the backend default is []: tanken_home_test.py)');
  const nearby = SETTINGS.slice(SETTINGS.indexOf('const gN = this._flowGroup(host, { header: t("Nearby") })'), SETTINGS.indexOf('Data: Tankerkönig, CC BY 4.0")));', SETTINGS.indexOf('const gN =')));
  assert.ok(nearby.includes('aria-checked') && nearby.includes('F.home = HOME_FUELS.filter') && nearby.includes('this._csBar()'), 'a switch changes the draft F.home and shows the save bar');
  assert.ok(!/callWS|casora\/tanken\/set/.test(nearby), 'a switch never saves at once (Studio settings are drafts)');
  assert.ok(/type: "casora\/tanken\/set", radius: cs\.F\.radius, cars: cs\.F\.cars, home_fuels: cs\.F\.home/.test(SETTINGS), '"Save settings" sends the draft');
}

// ── 13) Studio tile list: the line of a Fuel prices tile is the tile's text with a Home fuel type sensor, "Not set" without ──
{
  // tileStateWord is module-private in casora-panel.js: take the function text out of the source.
  const a = panel.indexOf('const tileStateWord = (kind, tile, ent, states, hass, settings) => {');
  assert.ok(a > 0, 'tileStateWord found');
  const tileStateWord = new Function(panel.slice(a, panel.indexOf('\n};', a) + 3) + '\nreturn tileStateWord;')();
  const tile = { template: 'casora_fuel_prices', variables: {} };
  const line = (...list) => { load({ _casoraUI: { stage: STAGE } }); return tileStateWord('casora_fuel_prices', tile, undefined, states(...list), {}, {}); };
  assert.equal(line(homeSensor({}, { state: '1.742' })), '1,742 € · E10', 'one Home fuel type: the tile text, not "Not set"');
  assert.equal(line(homeSensor({}, { state: '1.742' }, 'e10'), homeSensor({}, { state: '1.642' }, 'diesel')), '1,642 € · Diesel +1', 'two types: the short form');
  assert.equal(line(homeSensor({ source: null })), 'Keine Preisquelle', 'no price source: the tile text (the panel translates it)');
  assert.equal(line(), 'Not set', 'no Home fuel type sensor: still "Not set"');
  assert.equal(line(carSensor), 'Not set', 'a car sensor is no Home fuel type');
}

console.log('ok fuel_prices_tile');
